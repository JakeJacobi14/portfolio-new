import { Vector2 } from "./vector2.js";
import { dragK } from "./globals.js";
import { RigidBody } from "./rigidbody.js";


export class Polygon extends RigidBody {
    constructor(position, vertices, color, mass, bounciness, friction, name, isStatic = false) {
        super(position, color, mass, bounciness, friction, isStatic);
        this.type = "polygon";
        this.name = name;
        this.vertices = vertices;

        // "radius" is set to the size
        const sideLength = this.vertices[0].clone().sub(this.vertices[1]).magnitude();
        this.radius = sideLength / 2;
        this.boundingRadius = Math.max(...vertices.map(v => v.magnitude()));

        this.momentOfInertia = this.getMomentOfInertia();

        // since a polygon uses bounding radius as it's effective radius, and a circle uses normal radius
        this.sizeMetric = this.boundingRadius;

    }

    getMomentOfInertia() {
        if (this.isStatic) return 0; // inertia is 0 for static bodies
        // precomputed moments of inertia for squares and triangles
        const sideLength = this.radius * 2
        if (this.name === "square") {
            return (1 / 6) * this.mass * (sideLength ** 2);
        } else if (this.name === "triangle") {
            return (1 / 12) * this.mass * (sideLength ** 2);

        } else { // general function to be added and to replace the square and triangle hard coded cases later
            console.warn("moment of inertia not implemented");
            return 0;
        }
    }


    // loops through the polygon's world vertices and returns the most extreme vertices in each direction
    getBounds() {
        const worldVerts = this.getWorldVertices();
        let minX = Infinity; 
        let minY = Infinity;
        let maxX = -Infinity; 
        let maxY = -Infinity;

        for (const v of worldVerts) {
            if (v.x > maxX) maxX = v.x;
            if (v.x < minX) minX = v.x;

            if (v.y > maxY) maxY = v.y;
            if (v.y < minY) minY = v.y;
        }
        return {minX, maxX, minY, maxY}; // as an object, not an array
    }

    draw(ctx) {
        const worldVerts = this.getWorldVertices();
        ctx.beginPath();
        ctx.moveTo(worldVerts[0].x, worldVerts[0].y);
        for (let i = 1; i < worldVerts.length; i++) {
            ctx.lineTo(worldVerts[i].x, worldVerts[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = this.isAsleep ? "black" : this.color;
        ctx.fill();

    }

    // convert local vertex position to world position and rotation
    getWorldVertices() {
        const {x, y} = this.position;
        if (this.worldCache && this.cacheX === x && this.cacheY === y && this.cacheAngle === this.angle)
            return this.worldCache;
        this.cacheX = x;
        this.cacheY = y;
        this.cacheAngle = this.angle;
        this.worldCache = this.vertices.map(v => v.clone().rotate(this.angle).add(this.position));
        return this.worldCache;
    }

    // ADD PROPER IMPLEMENTATION FOR POLYGONS AT SOME TIME
    handleDrag(airDensity) {
        const speed = this.velocity.magnitude();

        if (speed > 0)  {
            const dragForce = this.velocity.clone().mult(
                0.5 * airDensity * 1.05 * ((this.radius * 2) ** 2) * speed * dragK // radius is width, 1.05 is a temporary drag coefficient
            );
            this.force.add(dragForce);
        }
    }

    containsPoint(point) {
        const worldVerts = this.getWorldVertices();
        for (let i = 0; i < worldVerts.length; i++) {
            const a = worldVerts[i];
            const b = worldVerts[i === worldVerts.length - 1 ? 0 : i + 1];
            const edge = b.clone().sub(a);
            const normal = new Vector2(edge.y, -edge.x);
            // to a point on the edge
            const toPoint = point.clone().sub(a);
            // outside the egde
            if (normal.dotProduct(toPoint) > 0)  {
                return false;
            }

        }
        return true;

    }


}