import { Vector2 } from "./vector2.js";
import { gravity, gK } from "./globals.js";

// parent class for objects that experience physics
export class RigidBody {
    isAsleep = false;
    asleepTimer = 0;
    isBeingDragged = false;
    angle = 0;
    angularVelocity = 0;
    isWall = false;
    force = new Vector2(0, 0);
    velocity = new Vector2(0, 0);
    acceleration = new Vector2(0, 0);
    constructor(position, color, mass, bounciness, friction, isStatic) {
        this.position = position;
        this.lastPosition = position.clone();
        this.mass = mass;
        this.bounciness = bounciness;
        this.friction = friction;
        this.isStatic = isStatic;
        this.color = !isStatic ? color : "#444";

    }

    update(dt, airDensity) {
        if (this.isAsleep || this.isStatic) return;
        // reset the forces to 0
        this.force.mult(0);
        // apply gravity force F=ma
        this.force.sub(gravity.clone().mult(this.mass * gK));

        // air resistance
        this.handleDrag(airDensity);

        // convert force to acceleration a = F/ma
        this.acceleration = this.force.clone().mult(1 / this.mass);

        // convert force to velocity
        this.velocity.sub(this.acceleration.clone().mult(dt));
        
        // convert velocity into position
        this.position.add(this.velocity.clone().mult(dt));

        this.angle += this.angularVelocity * dt; // update the rotation of the object
        this.angularVelocity *= Math.exp(-2.5 * dt); // angular damping 
        
        if (Math.abs(this.angularVelocity) < 0.02) { // objects spinning slow enough just get zeroed out
            this.angularVelocity = 0;
        }

    }


    // apply a bounce impulse
    bounce(dir) {
        // normalize direction vector
        const normal = dir.normalize();

        // compute the dot product of the x and y vectors
        const vDotN = this.velocity.dotProduct(normal);

        // apply velocity change
        // vVelocity -= vNormal * v dot n * (1 + bounciness)
        this.velocity.sub(normal.clone().mult(vDotN * (1 + this.bounciness)));
    }

    wake() {
        this.asleepTimer = 0;
        this.isAsleep = false;
    }

    updateLastPosition() {
        this.lastPosition.x = this.position.x;
        this.lastPosition.y = this.position.y;
    }

    // sleeping bodies
    updateObjectSleep(dt) {
        // if (this.isStatic) return;
        // const linearSpeed = this.velocity.magnitude();
        // const angularSpeed = Math.abs(this.angularVelocity);
        // if (linearSpeed < REST_SPEED_THRESHOLD && angularSpeed < ANGULAR_REST_THRESHOLD) {
        //     this.asleepTimer += dt;
        //     if (this.asleepTimer >= REST_TIME && !this.isAsleep) {
        //         this.isAsleep = true;
        //         this.velocity.mult(0);
        //         this.angularVelocity = 0;
        //     }
        // } else {
        //     this.asleepTimer = 0;
        //     this.isAsleep = false;
        // }
    }
}