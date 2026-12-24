import { Ball } from "./ball.js";
import { Polygon } from "./polygon.js";
import { colors, REST_SPEED_THRESHOLD } from "./globals.js";
import { Vector2 } from "./vector2.js";
// UI
import {
    radiusSlider, radiusValueDisplay, bouncinessValueDisplay, bouncinessSlider, airResistanceSlider, airResistanceValueDisplay,
    massSlider, massValueDisplay, frictionSlider, frictionValueDisplay, timeScaleSlider, timeScaleDisplay, resetTimeScaleButton,
    fpsDisplay, objectsDisplay, resetButton, spawnModeButton, pushModeButton, inspectModeButton, infoRadiusDisplay, infoMassDisplay,
    infoBouncinessDisplay, infoFrictionDisplay, infoBox, colorInfoDisplay, objectTypeDisplay, diagonalLine, circleButton, squareButton,
    triangleButton, staticCheckbox, angleValueDisplay, angleSlider, isStaticInfoDisplay
} from "./ui.js";

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

canvas.width = canvas.clientWidth;
canvas.height = canvas.clientHeight;

let mode = 1; // 1 for spawn, 2 for drag, 3 for inspect
let spawnMode = 1; // 1 for circle, 2 for square, 3 for triangle

let lastTime = performance.now();

let objects = [];

let fpsTimer = 0;

const iterations = 5;
const substeps = 8;

let airResistance = 1.225;

let timeScale = 1;

let nextObjectId = 0;

let maxSmallRadius = 25; // track the biggest object currently in the scene to determine cell size

const BIG_RADIUS = 30;

let isHolding = false;

// global variables to store mouse position, updated when the cursor is moved
let mouseX = 0;
let mouseY = 0;

let currentInfoObject;
let draggedObject = null;


function update(dt) {
    for (const object of objects) {
        if (object.isBeingDragged) continue;
        object.update(dt, airResistance);
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const object of objects) {
        object.draw(ctx);
    }

}

let totalPossible = 0, checks = 0, frames = 0, elapsed = 0, totalChecks = 0;
let lastReport = performance.now();

function clearStats() {
    frames = elapsed = totalChecks = totalPossible = 0;
    lastTime = lastReport = performance.now();
}

function loop() {
    if (document.hidden || !inView) {
        clearStats();
        requestAnimationFrame(loop);
        return;
    }
    checks = 0;
    // find deltaTime
    let currentTime = performance.now();
    let actualDt = (currentTime - lastTime) / 1000;
    // update the fps display every quarter second
    if (fpsTimer >= 0.25) {
        fpsDisplay.textContent = Math.round(1 / actualDt);
        fpsTimer = 0;
    }
    fpsTimer += actualDt;
    // if the program freezes or is tabbed out, don't create a massive deltaTime
    if (actualDt > 0.1) {
        actualDt = 0.016;
    }
    const dt = actualDt * timeScale;
    const physicsStart = performance.now();

    for (const ball of objects) {
        ball.updateLastPosition();
    }

    updateDrag(dt);

    // substeps, which reduce time in between calculations but do fewer corrective calculations
    let subDt = dt / substeps;
    for (let i = 0; i < substeps; i++) {

        update(subDt);

        resolveCollisons(subDt);
    }

    for (const object of objects) {
        object.updateObjectSleep(dt);
    }

    elapsed += performance.now() - physicsStart;
    totalChecks += checks;
    totalPossible += objects.length * (objects.length - 1) / 2 * iterations * substeps;
    frames++;
    if (currentTime - lastReport >= 400) {
        const fps = Math.round(frames * 1000 / (currentTime - lastReport));
        const count = objects.length - 4;
        const possible = totalPossible / frames;
        parent.postMessage({type:'physics-stats', count, fps, ms:elapsed/frames,
            checks:totalChecks/frames, possible}, location.origin);
        frames = elapsed = totalChecks = totalPossible = 0;
        lastReport = currentTime;
    }
    lastTime = currentTime;

    draw();

    requestAnimationFrame(loop);
    // setTimeout(loop, 0); // <-- fps test, with a clamped 4ms delay maybe
}

// impulses for collisions
// uses spatial hashing
function resolveCollisons(dt) {
    // build the new grid
    const grid = buildGrid();
    const neighborhoods = new Map();
    // calculate the physics k times
    for (let k = 0; k < iterations; k++) {
        for (let i = 0; i < objects.length; i++) {
            const b1 = objects[i];
            // check for radius size, for a hybrid spatial hashing
            // big balls check collision pairs manually, small ones use hashing
            if (b1.sizeMetric >= BIG_RADIUS || b1.isStatic) {
                // loop through every ball
                for (let j = 0; j < objects.length; j++) {
                    const b2 = objects[j];
                    // if the two are the same ball, skip the iteration
                    if (b1 === b2) continue;
                    // if the other ball is also big, then only check one id pair to avoid duplicating the collision
                    if ((b2.sizeMetric >= BIG_RADIUS || b2.isStatic) && b2.id < b1.id) continue;

                    narrowPhase(b1, b2);

                }
            } else {
                // for each ball, find its nearby balls (a ball can be in at most 4 cells the size of the ball)
                const near = getNearbyObjects(b1, grid, neighborhoods);
                // for each nearby ball, check to make sure we haven't already calculated the pair
                for (let j = 0; j < near.length; j++) {
                    const b2 = near[j];

                    // if the balls have the same id or we've already seen the pair, skip the pair
                    if (b2.id <= b1.id) continue; // skip self and already-covered pairs

                    // check for collision and resolve it
                    narrowPhase(b1, b2);

                }

            }

        }
    }
}

// actually handles the collision physics
// broad phase and narrow phase optimization
function narrowPhase(b1, b2) {
    checks++;
    // if both objects are asleep, skip the calculation
    if (b1.isAsleep && b2.isAsleep) return;

    if (b1.isAsleep && b2.velocity.magnitude() > REST_SPEED_THRESHOLD) b1.wake();
    if (b2.isAsleep && b1.velocity.magnitude() > REST_SPEED_THRESHOLD) b2.wake();

    // Walls are fixed, axis-aligned rectangles. Their bounding circles
    // include most of the arena, so test the actual rectangle first.
    if (b1.isWall && !b1.angle) {
        const extent = b1.vertices[0];
        if (Math.abs(b1.position.x - b2.position.x) > Math.abs(extent.x) + b2.sizeMetric ||
            Math.abs(b1.position.y - b2.position.y) > Math.abs(extent.y) + b2.sizeMetric) return;
    } else {
        const dx = b1.position.x - b2.position.x;
        const dy = b1.position.y - b2.position.y;
        const radius = b1.sizeMetric + b2.sizeMetric;
        if (dx * dx + dy * dy > radius * radius + 1e-8) return;
    }

    if (b1.type === "circle" && b2.type === "circle") {
        circleCircle(b1, b2);
    } else if (b1.type === "circle" && b2.type === "polygon") {
        circlePolygon(b1, b2);
    } else if (b1.type === "polygon" && b2.type === "circle") {
        // always keep the circle first and the polygon second
        circlePolygon(b2, b1);
    } else {
        polygonPolygon(b1, b2);
    }

}

// collision between two circles
function circleCircle(b1, b2) {
    // direction vector from the center of the two balls
    let dir = b1.position.clone().sub(b2.position);
    // magnitude the direction vector
    const dist = dir.magnitude();
    // sum of the radii, the ideal distance of touching balls
    const radiusSum = b1.radius + b2.radius;

    if (dist > radiusSum) return;

    // normalize the direction vector
    if (dist > 0) {
        dir.normalize();
    } else {
        dir = new Vector2(1, 0);
    }
    const overlap = radiusSum - dist;
    const contact = b2.position.clone().add(dir.clone().mult(b2.radius));

    resolveImpulse(b1, b2, dir, overlap, contact);
}

// collision between a polygon and a circle
function circlePolygon(b1, b2) {
    // AABB
    const posDiff = b1.position.clone().sub(b2.position);
    const radiusSum = b1.radius + b2.boundingRadius;

    // square both sides to avoid a square root call in vector.magnitude()
    if (posDiff.dotProduct(posDiff) > radiusSum ** 2) {
        return;
    }
    // SAT
    const vertices = b2.getWorldVertices();
    let highestEdgeDot = -Infinity;
    let bestEdge = 0;

    for (let i = 0; i < vertices.length; i++) {
        // get the 2 vertices and form the edge AB
        const a = vertices[i];
        // next point, unless i is the last vertex, in which case wrap around back to 0
        const b = vertices[i === vertices.length - 1 ? 0 : i + 1];
        // form the edge AB
        const edge = b.clone().sub(a);
        // (y, -x) is always outwards because the vertices are created clockwise
        const normal = new Vector2(edge.y, -edge.x).normalize();

        // calculate distance to the a point on the edge (point a works)
        const distToPoint = b1.position.clone().sub(a);
        // dot product this vector with the normal vector to get distance to the edge vector
        const distToEdge = distToPoint.dotProduct(normal);

        // if the distance to the edge is greater than any other saved edge, store it
        // this is to maximize heuristic elimination
        if (distToEdge > highestEdgeDot) {
            highestEdgeDot = distToEdge;
            bestEdge = i;
        }
    }

    // if the distance to an edge is greater than the radius of the ball, we can guarantee no collision
    if (highestEdgeDot > b1.radius) return;

    // take the best edge
    const a = vertices[bestEdge];
    const b = vertices[bestEdge === vertices.length - 1 ? 0 : (bestEdge + 1)];
    const edge = b.clone().sub(a);

    // if the greatest dot product is negative, the circle is inside the polygon 
    if (highestEdgeDot < 0) {
        const faceNormal = new Vector2(edge.y, -edge.x).normalize();

        const overlap = b1.radius - highestEdgeDot;

        // find the distance to the edge vector, and divide by the magnitude squared of the edge (vector projection)
        let t = b1.position.clone().sub(a).dotProduct(edge) / edge.dotProduct(edge);

        // clamp t so it always lies on the actual edge, and not possibly off the edge but in the same direction
        t = clamp(t, 0, 1);

        // start at a and move down the edge a distance t
        // start + direction * distance = our point
        const closestPoint = a.clone().add(edge.clone().mult(t));

        resolveImpulse(b1, b2, faceNormal, overlap, closestPoint);
        return;
    }
    
    // find the distance to the edge vector, and divide by the magnitude squared of the edge (vector projection)
    let t = b1.position.clone().sub(a).dotProduct(edge) / edge.dotProduct(edge);

    // clamp t so it always lies on the actual edge, and not possibly off the edge but in the same direction
    t = clamp(t, 0, 1);

    // start at a and move down the edge a distance t
    // start + direction * distance = our point
    const closestPoint = a.clone().add(edge.clone().mult(t));

    // find the distance between the ball and the real point
    let dir = b1.position.clone().sub(closestPoint);
    const dist = dir.magnitude();
    // if it's greater than the radius, no collision
    if (dist > b1.radius) return;

    // find how much the ball overlaps into the polygon
    const overlap = b1.radius - dist;

    // get the normal vector
    if (dist > 0) {
        dir.normalize();
    } else {
        dir = new Vector2(0, -1);
    }

    // the contact point is closestPoint
    resolveImpulse(b1, b2, dir, overlap, closestPoint);

}

// finds the edge on polygon a that intersects least with polygon b
function findMaxSeparation(vertsA, vertsB) {
    let bestSeparation = -Infinity;
    let bestIndex = 0;

    for (let i = 0; i < vertsA.length; i++) {
        // SAT
        const a = vertsA[i];
        const b = vertsA[i === vertsA.length - 1 ? 0 : i + 1];
        const edge = b.clone().sub(a);
        const axis = new Vector2(edge.y, -edge.x).normalize();
    
        // loop through each vertex of B and check how much they intersect with A's axis
        // least projects = most overlap
        let minProj = Infinity;
        for (const v of vertsB) {
            const proj = v.dotProduct(axis);
            if (proj < minProj) minProj = proj;
        }

        // overlap - edge position
        // positive means no collision, negative means collision
        const separation = minProj - a.dotProduct(axis);
    
        if (separation > bestSeparation) {
            bestSeparation = separation;
            bestIndex = i;
        }
    }

    return { separation: bestSeparation, edgeIndex: bestIndex };
}
// collision between two polygons
// collision between two polygons
function polygonPolygon(b1, b2) {
    // AABB
    const posDiff = b1.position.clone().sub(b2.position);
    const radiusSum = b1.boundingRadius + b2.boundingRadius;

    // square both sides to avoid a square root call in vector.magnitude()
    if (posDiff.dotProduct(posDiff) > radiusSum ** 2) {
        return;
    }
    const verts1 = b1.getWorldVertices();
    const verts2 = b2.getWorldVertices();
    const sepA = findMaxSeparation(verts1, verts2);
    // this means no collision
    if (sepA.separation > 0) {
        return;
    }

    // run seperation check for both polygons, because they might not be identical
    const sepB = findMaxSeparation(verts2, verts1);
    // this means no collision
    if (sepB.separation > 0) {
        return;
    }

    let referenceIsB1 = null;
    let referenceEdgeIndex = null;
    if (sepA.separation > sepB.separation - 0.1) {
        referenceIsB1 = true;
        referenceEdgeIndex = sepA.edgeIndex;
    } else {
        referenceIsB1 = false;
        referenceEdgeIndex = sepB.edgeIndex;
    }

    // edge manifold with the reference edge to find the incident edge
    const referenceVerts = referenceIsB1 ? verts1 : verts2;
    const a = referenceVerts[referenceEdgeIndex];
    // next point, unless referenceEdgeIndex is the last vertex, in which case wrap around back to 0
    const b = referenceVerts[referenceEdgeIndex === referenceVerts.length - 1 ? 0 : referenceEdgeIndex + 1];
    // form the edge AB
    const referenceEdge = b.clone().sub(a);
    // (y, -x) is always outwards because the vertices are created clockwise
    const referenceNormal = new Vector2(referenceEdge.y, -referenceEdge.x).normalize();
    const smallestAxis = referenceIsB1 ? referenceNormal.clone().mult(-1) : referenceNormal.clone();


    let minDotProduct = Infinity;
    let incidentEdgeIndex = null; // the eventual incident edge's index

    // loop through the other polygon to find the instance edge (edge most opposite to our referenc edge)
    const incidentVerts = referenceIsB1 ? verts2 : verts1;
    for (let i = 0; i < incidentVerts.length; i++) {
        // get 2 points on an edge AB
        const a = incidentVerts[i];
        const b = incidentVerts[i === incidentVerts.length - 1 ? 0 : i + 1];

        // find the normal vector of the edge
        const otherEdge = b.clone().sub(a);
        // normalizes both edges, rework in case referenceEdge is needed later
        const dotProduct = referenceEdge.normalize().dotProduct(otherEdge.normalize());
        // update the smallest overlap (we want to correct only as minimally as possible)
        if (dotProduct < minDotProduct) {
            minDotProduct = dotProduct;
            incidentEdgeIndex = i;
        }
    }

    if (incidentEdgeIndex === null) return;
    // compute the incident edge
    const aa = incidentVerts[incidentEdgeIndex];
    const bb = incidentVerts[incidentEdgeIndex === incidentVerts.length - 1 ? 0 : incidentEdgeIndex + 1];
    // const incidentEdge = bb.clone().sub(aa);


    // clip points on the new edge that are past a in that direction
    let points = clipSegment(aa, bb, referenceEdge.clone().mult(-1), a);
    // if there is no collision
    if (points.length < 2) {
        return;
    }

    // run clip again, this time on the other side, and with b
    points = clipSegment(points[0], points[1], referenceEdge, b);
    if (points.length < 2) {
        return;
    }

    // loop through each candidate point and make sure the polygons are touching at that point
    const contacts = [];
    for (const p of points) {
        // make sure the incident points are touching the reference edge
        const depth = -(referenceNormal.dotProduct(p.clone().sub(a)));
        if (depth > 0) {
            contacts.push({ point: p, depth });
        }
    }

    // FIX: snapshot the approach velocity ONCE, before any contact in this manifold
    // gets resolved, so the "is this a resting contact" decision isn't made using
    // velocity that's already been partially cancelled by a sibling contact point.
    const relVelSnapshot = b1.velocity.clone().sub(b2.velocity);
    const initialVelAlongNormal = relVelSnapshot.dotProduct(smallestAxis);

    // resolve an impulse per surviving contact point
    for (const c of contacts) {
        resolveImpulse(b1, b2, smallestAxis.clone(), c.depth / contacts.length, c.point, initialVelAlongNormal);
    }

    // two polygons overlapping
    // the right polygon's furthest intersecting points is the most extreme vertex in the direction opposite the axis
    // const deepOnB1 = findExtremeVertex(verts1, smallestAxis.clone().mult(-1));
    // // the left polygon's intersect point is the furthest vertex in the direction of the axis from b2 to b1 (smallestAxis)
    // const deepOnB2 = findExtremeVertex(verts2, smallestAxis);
    // // average the two vertices to approximate the contact point
    // const contact = deepOnB1.clone().add(deepOnB2).mult(0.5);

    // resolveImpulse(b1, b2, smallestAxis, smallestOverlap, contact);

}

// Helper function to find the furthest point on a set of vertices from a direction
function findExtremeVertex(vertices, dir) {
    let best = vertices[0];
    let highest = -Infinity;
    for (const v of vertices) {
        // project the vertex onto an axis
        const dist = v.dotProduct(dir);
        // if the distance is higher than the max, update it
        if (dist > highest) {
            highest = dist;
            best = v;
        }
    }
    // return the vertex with the highest dotProduct
    return best;
}


// generic impulse for rigidbodies
function resolveImpulse(b1, b2, normal, overlap, contact, manifoldVelAlongNormal = null) {

    // inverse masses, needed a few times 
    const invMass1 = getInvMass(b1);
    const invMass2 = getInvMass(b2);

    // dont count collisions between static bodies
    if (invMass1 === 0 && invMass2 === 0) return;


    // they overlap, push them apart before applying impulses
    if (overlap > 0) {

        // slop damping
        // percent correction each iteration
        const percent = 0.9;
        // overlap amount to ignore 
        const slop = 0.03;

        const correction = Math.max(overlap - slop, 0) * percent;

        // balls with more mass in a collision move less
        const totalMass = invMass1 + invMass2;

        b1.position.add(normal.clone().mult(correction * invMass1 / totalMass));
        b2.position.sub(normal.clone().mult(correction * invMass2 / totalMass));
    }

    // find relative velocity between b1 and b2
    // const relativeVelocity = b1.velocity.clone().sub(b2.velocity);
    const b1ContactAxis = contact ? contact.clone().sub(b1.position) : new Vector2(0, 0);
    const b2ContactAxis = contact ? contact.clone().sub(b2.position) : new Vector2(0, 0);

    let b1Velocity = new Vector2(b1.velocity.x + -b1.angularVelocity * b1ContactAxis.y, b1.velocity.y + b1.angularVelocity * b1ContactAxis.x);
    let b2Velocity = new Vector2(b2.velocity.x + -b2.angularVelocity * b2ContactAxis.y, b2.velocity.y + b2.angularVelocity * b2ContactAxis.x);
    let relativeVelocity = b1Velocity.sub(b2Velocity);

    // take dot product
    const velAlongNormal = relativeVelocity.dotProduct(normal);

    // if the dot product (velocity along axis of collision) is greater than 0, skip
    if (velAlongNormal > 0) return;

    // it's more physically accurate to take the minimum of the two bounciness values instead of averaging the values
    // let collisionBounciness = (b1.bounciness + b2.bounciness) / 2;
    let collisionBounciness = Math.min(b1.bounciness, b2.bounciness);

    // FIX: use the manifold-wide snapshot (taken before ANY contact point in this
    // collision was resolved) to decide if this is a resting/micro contact, instead
    // of the live velAlongNormal, which may already be near-zero because a sibling
    // contact point (e.g. the other corner of a square) was just resolved a moment
    // ago and already absorbed most of the impact velocity.
    const restCheckVelocity = manifoldVelAlongNormal !== null ? manifoldVelAlongNormal : velAlongNormal;

    // if the collision is tiny, don't even bounce at all (avoid microbounces)
    if (Math.abs(restCheckVelocity) < REST_SPEED_THRESHOLD) {
        collisionBounciness = 0;

    } else {
        b1.wake();
        b2.wake();
    }

    // standard 2d engine method for collisions as opposed to 1D elastic collision method
    let r1CrossN = Vector2.crossProduct(b1ContactAxis, normal);
    let r2CrossN = Vector2.crossProduct(b2ContactAxis, normal);

    let denominator = invMass1 + invMass2 + (r1CrossN ** 2) * getInvInertia(b1) + (r2CrossN ** 2) * getInvInertia(b2);

    const j = -(1 + collisionBounciness) * velAlongNormal / denominator;

    const impulse = normal.clone().mult(j);

    // update positional velocities
    b1.velocity.add(impulse.clone().mult(invMass1));

    // update angular velocities
    b1.angularVelocity += getInvInertia(b1) * Vector2.crossProduct(b1ContactAxis, impulse);
    b2.angularVelocity -= getInvInertia(b2) * Vector2.crossProduct(b2ContactAxis, impulse);

    // this last because impulse gets corrupted
    b2.velocity.sub(impulse.mult(invMass2));


    // coulomb friction (object to object)
    // rotate the normal vector 90 degrees to find the tangent vector (normal to the normal)
    const tangentVector = new Vector2(normal.y, -normal.x).normalize(); // not sure if need to normalize here?

    // recompute b1 and b2 velocity to find the new relative velocity
    b1Velocity = new Vector2(b1.velocity.x + -b1.angularVelocity * b1ContactAxis.y, b1.velocity.y + b1.angularVelocity * b1ContactAxis.x);
    b2Velocity = new Vector2(b2.velocity.x + -b2.angularVelocity * b2ContactAxis.y, b2.velocity.y + b2.angularVelocity * b2ContactAxis.x);
    relativeVelocity = b1Velocity.sub(b2Velocity);

    // compute the velocity on the tangent by dotting the relative velocity to the tangent vector
    const velOnTangent = relativeVelocity.dotProduct(tangentVector);

    // recompute the force, but this time on the tangent vector for friction instead of for bouncing
    // Here it should be "r1CrossT" for tangent but I don't want to define new variables
    r1CrossN = Vector2.crossProduct(b1ContactAxis, tangentVector);
    r2CrossN = Vector2.crossProduct(b2ContactAxis, tangentVector);

    denominator = invMass1 + invMass2 + (r1CrossN ** 2) * getInvInertia(b1) + (r2CrossN ** 2) * getInvInertia(b2);

    let jFriction = -velOnTangent / denominator; // no bounciness term in regards to friction

    // standard engine average, for friction the geometrical average is typically better than the algebraic average
    const muDynamic = Math.sqrt(b1.friction * b2.friction) * 0.03; // slider goes from 0-10 instead of 0-1
    const muStatic = muDynamic * 1.25;

    // the amount of resistence is capped by how hard the two objects are pressed together
    // jF <= mu * jN
    const maxMagnitude = muDynamic * Math.abs(j);
    const maxStatic = muStatic * Math.abs(j);

    // static friction
    if (Math.abs(jFriction) > maxStatic) {
        jFriction = clamp(jFriction, -maxMagnitude, maxMagnitude);
    }

    const frictionImpulse = tangentVector.mult(jFriction);

    // update positional velocities
    b1.velocity.add(frictionImpulse.clone().mult(invMass1));

    // update angular velocities.
    b1.angularVelocity += getInvInertia(b1) * Vector2.crossProduct(b1ContactAxis, frictionImpulse);
    b2.angularVelocity -= getInvInertia(b2) * Vector2.crossProduct(b2ContactAxis, frictionImpulse);

    // this last because impulse gets corrupted
    b2.velocity.sub(frictionImpulse.mult(invMass2));

}
// helper function for collision manifold
function clipSegment(v1, v2, refNormal, refPoint) {
    const d1 = refNormal.dotProduct(v1.clone().sub(refPoint));
    const d2 = refNormal.dotProduct(v2.clone().sub(refPoint));

    // both inside, no clipping
    if (d1 <= 0 && d2 <= 0) {
        return [v1, v2];
    }

    // both outside, return neither vertex
    if (d1 > 0 && d2 > 0) {
        return [];
    }

    // t is the how far is d1 in the whole journey from d1 to d2
    const t = d1 / (d1 - d2);
    // where the incident edge exits the reference edge
    const intersection = v1.clone().add(v2.clone().sub(v1).mult(t));
    // one in one out, clip just the outside part
    if (d1 <= 0) {
        return [v1, intersection];
    } else {
        return [v2, intersection];
    }
}

// helper function which returns the overlap between two intervals
// by subtracting the smaller endpoint with the greater startpoint
function getOverlap(b1, b2) {
    return Math.min(b1.max, b2.max) - Math.max(b1.min, b2.min);
}

// construct the grid for splicing
function buildGrid() {
    // the cell size must be as big as the biggest ball
    const cellSize = maxSmallRadius * 2;
    // new map
    /* 
     we use a map opposed to a 2d array because a map doesn't require us to pre-allocate memory,
     when most likely, most of the screen is empty at any given time
     */
    const grid = new Map();
    // loop through all the balls, create a key of which cell they would be in for X and Y
    for (const object of objects) {
        if (object.sizeMetric >= BIG_RADIUS || object.isStatic) continue;
        const cellX = Math.floor(object.position.x / cellSize);
        const cellY = Math.floor(object.position.y / cellSize);
        const key = cellKey(cellX, cellY)

        // if the grid doesn't have that cell yet, create it and initialize it to empty
        if (!grid.has(key)) {
            grid.set(key, []);
        }
        // add the ball to its entry in the map
        grid.get(key).push(object);
    }
    return grid;
}

// find other objects in the passed-in object's cell and 8 neighboring cells
function getNearbyObjects(obj, grid, neighborhoods) {
    // the cell size must be as big as the biggest obj
    const cellSize = maxSmallRadius * 2;

    // find which cells the obj is in
    const cellX = Math.floor(obj.position.x / cellSize);
    const cellY = Math.floor(obj.position.y / cellSize);

    // nearby objects within the 9 cells we're searching
    // Grid membership is fixed for this substep. Look up the current cell
    // each pass because the previous impulse may have moved the body.
    const center = cellKey(cellX, cellY);
    const cached = neighborhoods.get(center);
    if (cached) return cached;
    const near = [];
    neighborhoods.set(center, near);

    // left to right, bottom to top, search one cell on either side
    for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
            // check the object's cell plus the 8 surrounding it
            const key = cellKey(cellX + x, cellY + y);
            const cell = grid.get(key);

            if (cell !== undefined) {
                for (const nearObj of cell) {
                    near.push(nearObj);
                }
            }
        }
    }

    return near;
}

// dragging an object around in the "drag" mode
function updateDrag(dt) {
    if (!isHolding || !draggedObject) return;

    const bounds = draggedObject.getBounds();
    
    const leftOffset = draggedObject.position.x - bounds.minX;
    const rightOffset = bounds.maxX - draggedObject.position.x;
    const topOffset = draggedObject.position.y - bounds.minY;
    const bottomOffset = bounds.maxY - draggedObject.position.y;

    const target = new Vector2(
        clamp(mouseX, leftOffset, canvas.width - rightOffset),
        clamp(mouseY, topOffset, canvas.height - bottomOffset)
    );

    if (dt > 0) {
        // velocity = change in position over time
        const instantVelocity = target.clone().sub(draggedObject.position).mult(1 / dt);
        // multiplied by 0.4 so a small touch doesn't send the balls flying
        draggedObject.velocity = draggedObject.velocity.clone().mult(0.4).add(instantVelocity.mult(0.4));
    }

    // move the dragged ball to the mouse position
    // LERP it
    draggedObject.position.x += (target.x - draggedObject.position.x) * 0.5;
    draggedObject.position.y += (target.y - draggedObject.position.y) * 0.5;

    // for when the ball gets released, it flies accurately
    draggedObject.velocity = draggedObject.position.clone().sub(draggedObject.lastPosition).mult(1 / dt);
}

// Helper function to clamp the first parameter to a min and max value
function clamp(n, min, max) {
    if (n < min) {
        return min;
    } else if (n > max) {
        return max;
    }
    return n;
}

// Helper function to get a unique int key for any 2 cells
function cellKey(cellX, cellY) {
    // turn string keys into int keys

    /*
     Step 1: shift negatives to positive, by adding (2^16 / 2) to cellX, which is 32768. The new range is 0...65535
     Step 2: Shift x left by 16 bits, by multiplying by 2^16
     Step 3: Add y, to fill the final 16 bits (remember to also shift y to positive)
     This gives 32 unique bits to represent our coordinate system of any number of cells up to 2^16
     We're basically packing 2 16-bit ints together, which is faster than string hashing because of string allocation
     */

    return (cellX + 32768) * 65536 + (cellY + 32768);
}

// function to spawn a ball in as well as do other stuff
function spawnBall(posVector, radius, color, mass, bounciness, friction, isStatic = false) {
    // position vector, radius, color, mass, bounciness
    const ball = new Ball(posVector, radius, color, mass, bounciness, friction, isStatic);
    // increment ball id
    ball.id = nextObjectId++;
    // add the ball to the array of balls in the scene
    objects.push(ball);
    // update maxSmallRadius (largest radius below BIG_RADIUS)
    if (radius < BIG_RADIUS && !ball.isStatic) {
        maxSmallRadius = Math.max(maxSmallRadius, radius);
    }
    objectsDisplay.textContent = objects.length - 4;


}

function spawnPolygon(posVector, vertices, color, mass, bounciness, friction, type, isStatic = false) {
    const polygon = new Polygon(posVector, vertices, color, mass, bounciness, friction, type, isStatic);
    polygon.id = nextObjectId++;
    objects.push(polygon);
    if (polygon.boundingRadius < BIG_RADIUS && !polygon.isStatic) {
        maxSmallRadius = Math.max(maxSmallRadius, polygon.boundingRadius);
    }
    objectsDisplay.textContent = objects.length - 4;
    // polygon.angularVelocity = 2;

}

// Helper function to return the inverse mass of an object
// dragged objects act as infinite pass
function getInvMass(obj) {
    return (obj.isBeingDragged || obj.isStatic || obj.isAsleep) ? 0 : 1 / obj.mass;
}

// Same as invMass but for inertia
function getInvInertia(obj) {
    if (obj.isStatic || obj.isAsleep) return 0;
    const inertia = obj.momentOfInertia;
    return inertia ? 1 / inertia : 0;
}

// Helper function to get a random number in a range
function randomRange(min, max) {
    return Math.random() * (max - min) + min;
}

// Helper function to reset the scene
function resetScene() {
    clearStats();
    isHolding = false;
    draggedObject = null;
    objects = [];

    nextObjectId = 0; // not needed but simple

    spawnWalls();
    
    radiusSlider.value = 25;
    maxSmallRadius = 25;
    radiusValueDisplay.textContent = radiusSlider.value;

    bouncinessSlider.value = 0.65;
    bouncinessValueDisplay.textContent = bouncinessSlider.value;

    airResistanceSlider.value = 1.225;
    airResistance = 1.225;
    airResistanceValueDisplay.textContent = airResistanceSlider.value;

    massSlider.value = 25;
    massValueDisplay.textContent = massSlider.value;

    frictionSlider.value = 2;
    frictionValueDisplay.textContent = frictionSlider.value;

    angleSlider.value = 0;
    angleValueDisplay.textContent = angleSlider.value;

    timeScaleSlider.value = 1;
    timeScaleDisplay.textContent = timeScaleSlider.value;
    timeScale = 1;

    staticCheckbox.checked = false;

    mode = 1; // reset to spawn mode
    spawnModeButton.classList.add("active");
    pushModeButton.classList.remove("active");
    inspectModeButton.classList.remove("active");

    spawnMode = 1; // reset to circle spawning
    squareButton.classList.remove("active");
    circleButton.classList.add("active");
    triangleButton.classList.remove("active")

    objectsDisplay.textContent = objects.length - 4;

    updateInfoPanel(null);

}

// Resizes the canvas when the window size is changed
function resizeCanvas() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;

    objects = objects.filter(obj => !obj.isWall);
    spawnWalls();

    // clamp objects into the walls' bounds so they dont go offscreen
    for (const obj of objects) {
        if (obj.isWall) continue;
        
        const bounds = obj.getBounds();
        const leftOffset = obj.position.x - bounds.minX;
        const rightOffset = bounds.maxX - obj.position.x;
        const topOffset = obj.position.y - bounds.minY;
        const bottomOffset = bounds.maxY - obj.position.y;

        // clamp the object's position to be within the screen
        obj.position.x = clamp(obj.position.x, leftOffset, canvas.width - rightOffset);
        obj.position.y = clamp(obj.position.y, topOffset, canvas.height - bottomOffset);
    }
}

// web audio context
let audioCtx;
function soundContext() {
    try {
        audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
        return audioCtx;
    } catch {
        return null;
    }
}

// function to play a blip sound effect
// credit to claude for this function
function playSpawnSound() {
    const audioCtx = soundContext();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
}
// button click sound effect
function playClickSound() {
    const audioCtx = soundContext();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(700, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.04);
}
// slider movement sound effect
function playSliderTick() {
    const audioCtx = soundContext();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(2100, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.015);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.015);
}


function spawnBatch(count, spawnPolygons) {
    resetScene();
    for (let i = 0; i < count; i++) {
        const x = randomRange(0, canvas.width);
        const y = randomRange(0, canvas.height);
        const posVector = new Vector2(x, y);
        const randomNum = Math.floor(randomRange(0, 8));
        if (spawnPolygons && randomNum <= 1) { // one in 8 chance to spawn a square 
            const size = Math.round(randomRange(8, 17));
            const vertices = randomNum === 1 ? makeSquareVertices(size * 2) : makeTriangleVertices(size * 2);
            
            const color = colors[Math.floor(randomRange(0, colors.length))];
            const mass = Math.round(randomRange(1, 100));
            const bounciness = Math.round(randomRange(0, 0.99));
            const friction = Math.round(randomRange(0, 10));

            spawnPolygon(posVector, vertices, color, mass, bounciness, friction, randomNum === 1 ? "square" : "triangle");
        } else {
            const radius = Math.round(randomRange(8, 17));
            const color = colors[Math.floor(randomRange(0, colors.length))];
            const mass = Math.round(randomRange(1, 100));
            const bounciness = Math.round(randomRange(0, 0.99));
            const friction = Math.round(randomRange(0, 10));
        
            spawnBall(posVector, radius, color, mass, bounciness, friction);
        }
    }

    clearStats();
}

let inView = true;
function command(key) {
    if (key === 't') spawnHundred();
    if (key === 'r') resetScene();
    if (key === 'y' || key === 'u') {
        playSpawnSound();
        spawnBatch(300, key === 'u');
    }
}
window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== location.origin) return;
    if (event.data?.type === 'physics-key') command(event.data.key);
    if (event.data?.type === 'physics-visible') inView = event.data.visible;
});

function updateInfoPanel(object) {
    if (object !== currentInfoObject) {
        currentInfoObject = object;
        if (object === null) {
            infoBox.style.display = "none";
            return;
        }
        if (object.type === "circle") {
            objectTypeDisplay.textContent = "CIRCLE ";
        } else if (object.name === "square") {
            objectTypeDisplay.textContent = "SQUARE  ";
        } else if (object.name === "triangle") {
            objectTypeDisplay.textContent = "TRIANGLE ";

        }
        infoRadiusDisplay.textContent = object.radius;
        infoMassDisplay.textContent = object.mass;
        infoBouncinessDisplay.textContent = object.bounciness;
        infoFrictionDisplay.textContent = object.friction;
        isStaticInfoDisplay.textContent = object.isStatic ? "YES" : "NO";

        colorInfoDisplay.textContent = "// " + object.color;

        infoBox.style.display = "flex";

        playSliderTick();
    }

    // update the info box position for edges of the screen
    const updateX = mouseX < canvas.width - infoBox.offsetWidth - 100;
    const updateY = mouseY > infoBox.offsetHeight + 40;
    const boxLeft = updateX ? mouseX + 60 : mouseX - 60 - infoBox.offsetWidth;
    const boxTop = updateY ? mouseY - 200 : mouseY + 200 - infoBox.offsetHeight;
    infoBox.style.left = `${boxLeft}px`;
    infoBox.style.top = `${boxTop}px`;

    const boxRight = boxLeft + infoBox.offsetWidth;
    const boxBottom = boxTop + infoBox.offsetHeight;

    // find the closest point to the box
    const anchorX = clamp(mouseX, boxLeft, boxRight);
    const anchorY = clamp(mouseY, boxTop, boxBottom);
    
    // convert to coordinates respective to the box
    const localAnchorX = anchorX - boxLeft;
    const localAnchorY = anchorY - boxTop;
    const localMouseX = mouseX - boxLeft;
    const localMouseY = mouseY - boxTop;

    // get the direction from the anchor to the mouse
    const dx = localMouseX - localAnchorX;
    const dy = localMouseY - localAnchorY;

    // mathmatically compute angle to the box
    const length = Math.sqrt(dx ** 2 + dy ** 2);
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;

    diagonalLine.style.left = `${localAnchorX}px`;
    diagonalLine.style.top = `${localAnchorY}px`;
    diagonalLine.style.width = `${length}px`;
    diagonalLine.style.transform = `rotate(${angle}deg)`;

    // update the corners if one or the other is true, but not both
    infoBox.classList.toggle("flipped", updateX !== updateY);

   
}

function makeSquareVertices(size) {
    const k = size / 2;
    return [
        new Vector2(-k, -k), new Vector2(k, -k),
        new Vector2(k, k), new Vector2(-k, k)
    ];
}

function makeRectangleVertices(width, height) {
    const hw = width / 2;
    const hh = height / 2;
    return [
        new Vector2(-hw, -hh), new Vector2(hw, -hh),
        new Vector2(hw, hh), new Vector2(-hw, hh)
    ];
}

function makeTriangleVertices(size) {
    const k = size * Math.sqrt(3) / 3;
    // coordinates to form an equilateral triangle
    return [
        new Vector2(0, -k), new Vector2(size / 2, k / 2),
        new Vector2(-size / 2, k / 2)
    ];
}


function spawnWalls() {
    const thickness = 60;
    const overhang = 200; // extra just in case

    // floor
    spawnPolygon(new Vector2(canvas.width / 2, canvas.height + thickness / 2), 
                 makeRectangleVertices(canvas.width + overhang * 2, thickness), 
                 "black", 1, 0.5, 5, "square", true);
    objects[objects.length - 1].isWall = true;

    // ceiling
    spawnPolygon(new Vector2(canvas.width / 2, -thickness / 2), 
                 makeRectangleVertices(canvas.width + overhang * 2, thickness), 
                 "black", 1, 0.5, 5, "square", true);
    objects[objects.length - 1].isWall = true;

    // left wall
    spawnPolygon(new Vector2(-thickness / 2, canvas.height / 2),
                 makeRectangleVertices(thickness, canvas.height + overhang * 2), 
                 "black", 1, 0.5, 5, "square", true);
    objects[objects.length - 1].isWall = true;

    // right wall
    spawnPolygon(new Vector2(canvas.width + thickness / 2, canvas.height / 2),
                 makeRectangleVertices(thickness, canvas.height + overhang * 2), 
                 "black", 1, 0.5, 5, "square", true);
    objects[objects.length - 1].isWall = true;

}

// detect right clicks, cancel the normal right click menu popup and delete any hovered-over polygons
canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();

    // same code as for dragging
    // get mouse position
    const rect = canvas.getBoundingClientRect();

    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;

    // delete balls (work backwards)
    for (let i = objects.length - 1; i >= 0; i--) {
        const obj = objects[i];
        if (obj.containsPoint(new Vector2(mouseX, mouseY))) {
            
            objects.splice(i, 1); // at index i, remove 1 element

            // update maxSmallRadius
            let max = 25;
            for (const obj of objects) {
                if (obj.sizeMetric < BIG_RADIUS && !obj.isStatic) {
                    max = Math.max(max, obj.sizeMetric);
                }
            }
            maxSmallRadius = max;

            objectsDisplay.textContent = objects.length - 4;
            playClickSound();
            break; // only delete the first object found
        }
    }
});
// summon one ball
canvas.addEventListener("click", (event) => {
    // spawn mode
    if (mode === 1) {

        // plop sound when a ball is spawned
        playSpawnSound();

        // get mouse position
        const rect = canvas.getBoundingClientRect();

        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        // small nudge so clicking twice in the same spot won't stack balls
        const nudge = randomRange(0.01, 0.02);
        const posVector = new Vector2(x + nudge, y + nudge);

        const color = colors[Math.floor(randomRange(0, colors.length))]
        const mass = parseFloat(massSlider.value);
        const bounciness = parseFloat(bouncinessSlider.value);
        const friction = parseFloat(frictionSlider.value);
        const isStatic = staticCheckbox.checked;

        const radius = parseFloat(radiusSlider.value); // radius acts as size for squares

        // angle to spawn the object with
        const angleDeg = parseFloat(angleSlider.value);
        const angleRad = angleDeg * Math.PI / 180;

        if (spawnMode === 1) {
            spawnBall(posVector, radius, color, mass, bounciness, friction, isStatic);
            objects[objects.length - 1].angle = angleRad;

        } else if (spawnMode === 2) {
            const vertices = makeSquareVertices(radius * 2);
            spawnPolygon(posVector, vertices, color, mass, bounciness, friction, "square", isStatic);
            objects[objects.length - 1].angle = angleRad;

        } else if (spawnMode === 3) {
            const vertices = makeTriangleVertices(radius * 2);
            spawnPolygon(posVector, vertices, color, mass, bounciness, friction, "triangle", isStatic);
            objects[objects.length - 1].angle = angleRad;

        }
        
    }
});

// hold tracking for the push mode
canvas.addEventListener("mousedown", (event) => {
    if (mode === 2) {
        // get mouse position
        const rect = canvas.getBoundingClientRect();

        mouseX = event.clientX - rect.left;
        mouseY = event.clientY - rect.top;
        // drag balls (start at the end and work backwards to grab topmost object)
        for (let i = objects.length - 1; i >= 0; i--) {
            const obj = objects[i];
            if (obj.isWall) return; // can't drag walls
            // if (obj.isStatic) return;
            if (obj.containsPoint(new Vector2(mouseX, mouseY))) {
                draggedObject = obj;
                draggedObject.isBeingDragged = true;
                draggedObject.wake(); // wake if sleeping
                isHolding = true;
                break;
            }
        }
        // const power = 10000;

        // constantlyPushBalls(power);
    }
});
document.addEventListener("mouseup", () => {
    if (draggedObject) {
        draggedObject.isBeingDragged = false;
        draggedObject = null;
    }
    isHolding = false;

});
// canvas.addEventListener("mouseleave", () => {
//     isHolding = false;

// });
document.addEventListener("mousemove", (event) => {
    // update mouse position
    const rect = canvas.getBoundingClientRect();

    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    if (mode === 3) {
        for (const object of objects) {
            if (object.isWall) continue; // don't want to inspect walls
            // mouse is overlapping with an object
            if (object.containsPoint(new Vector2(mouseX, mouseY))) {
                updateInfoPanel(object);
                return;
            }
        }
        updateInfoPanel(null);
    }
});

// R to reset canvas
document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    command(event.key.toLowerCase());
});

function spawnHundred() {
    // plop sound when something is spawned
    playSpawnSound();
    const x = canvas.width / 2;
    const y = canvas.height / 3;
    for (let i = 0; i < 100; i++) {
        if (spawnMode === 1) { // ball
            // small nudge so clicking twice in the same spot won't stack balls
            const nudge = randomRange(0.01, 0.02);
            const posVector = new Vector2(x + nudge, y + nudge);

            const radius = parseFloat(radiusSlider.value);

            const color = colors[Math.floor(randomRange(0, colors.length))]
            const mass = parseFloat(massSlider.value);
            const bounciness = parseFloat(bouncinessSlider.value);
            const friction = parseFloat(frictionSlider.value);

            spawnBall(posVector, radius, color, mass, bounciness, friction);
        } else if (spawnMode === 2) { // square
            const nudge = randomRange(0.01, 0.02);
            const posVector = new Vector2(x + nudge, y + nudge);

            const size = parseFloat(radiusSlider.value);
            const vertices = makeSquareVertices(size * 2);
            
            const color = colors[Math.floor(randomRange(0, colors.length))]
            const mass = parseFloat(massSlider.value);
            const bounciness = parseFloat(bouncinessSlider.value);
            const friction = parseFloat(frictionSlider.value);

            spawnPolygon(posVector, vertices, color, mass, bounciness, friction, "square");
        } else if (spawnMode === 3) { // triangle
            const nudge = randomRange(0.01, 0.02);
            const posVector = new Vector2(x + nudge, y + nudge);

            const size = parseFloat(radiusSlider.value);
            const vertices = makeTriangleVertices(size * 2);
            
            const color = colors[Math.floor(randomRange(0, colors.length))]
            const mass = parseFloat(massSlider.value);
            const bounciness = parseFloat(bouncinessSlider.value);
            const friction = parseFloat(frictionSlider.value);

            spawnPolygon(posVector, vertices, color, mass, bounciness, friction, "triangle");
        }
        
    }
}


// update radius value in the slider
radiusSlider.addEventListener("input", () => {
    radiusValueDisplay.textContent = radiusSlider.value;
    playSliderTick();
});
// update bounciness value in the slider
bouncinessSlider.addEventListener("input", () => {
    bouncinessValueDisplay.textContent = bouncinessSlider.value;
    playSliderTick();
});
// update air resistance value in the slider
airResistanceSlider.addEventListener("input", () => {
    airResistanceValueDisplay.textContent = airResistanceSlider.value;
    airResistance = airResistanceSlider.value;
    playSliderTick();
});
// update mass value in the slider
massSlider.addEventListener("input", () => {
    massValueDisplay.textContent = massSlider.value;
    playSliderTick()
});
// update friction value in the slider
frictionSlider.addEventListener("input", () => {
    frictionValueDisplay.textContent = frictionSlider.value;
    playSliderTick();
});
// update time scale value in the slider
timeScaleSlider.addEventListener("input", () => {
    timeScaleDisplay.textContent = timeScaleSlider.value;
    timeScale = timeScaleSlider.value;
    playSliderTick();
});
// update angle value in the slider
angleSlider.addEventListener("input", () => {
    angleValueDisplay.textContent = angleSlider.value;
    playSliderTick();
});
// listener for the time scale reset button
resetTimeScaleButton.addEventListener("click", () => {
    timeScaleSlider.value = 1;
    timeScaleDisplay.textContent = "1";
    timeScale = 1;
    playClickSound();

});

resetButton.addEventListener("click", () => {
    resetScene();
    playClickSound();
});

spawnModeButton.addEventListener("click", () => {
    mode = 1;
    spawnModeButton.classList.add("active");
    inspectModeButton.classList.remove("active");
    pushModeButton.classList.remove("active");
    playClickSound();

});
pushModeButton.addEventListener("click", () => {
    mode = 2;
    spawnModeButton.classList.remove("active");
    inspectModeButton.classList.remove("active");
    pushModeButton.classList.add("active");
    playClickSound();

});
inspectModeButton.addEventListener("click", () => {
    mode = 3;
    spawnModeButton.classList.remove("active");
    pushModeButton.classList.remove("active");
    inspectModeButton.classList.add("active");
    playClickSound();

});

circleButton.addEventListener("click", () => {
    spawnMode = 1;
    squareButton.classList.remove("active");
    circleButton.classList.add("active");
    triangleButton.classList.remove("active");
    playClickSound();

});
squareButton.addEventListener("click", () => {
    spawnMode = 2;
    circleButton.classList.remove("active");
    squareButton.classList.add("active");
    triangleButton.classList.remove("active");
    playClickSound();

});
triangleButton.addEventListener("click", () => {
    spawnMode = 3;
    circleButton.classList.remove("active");
    squareButton.classList.remove("active");
    triangleButton.classList.add("active");
    playClickSound();

});


// listener to resize canvas
new ResizeObserver(() => {
    if (canvas.clientWidth && canvas.clientHeight &&
        (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight)) resizeCanvas();
}).observe(canvas);


resizeCanvas();
resetScene();
loop();


/* TODO: 
 1. add random polygon creation
 3. add warm starting to fix in-place rotation in large piles and sliding blocks in a pile 
 OPTIMIZATIONS:
 2. cache axes for polygon-polygon
 3. finish sleeping bodies
 5. drawImg ball coloring optimization
 */
parent.postMessage({type:'physics-ready'}, location.origin);
