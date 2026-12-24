import { circleDragCoefficient, dragK } from "./globals.js";
import { RigidBody } from "./rigidbody.js";

export class Ball extends RigidBody {

   constructor(position, radius, color, mass, bounciness, friction, isStatic = false) {
        super(position, color, mass, bounciness, friction, isStatic);
        this.type = "circle";
        this.radius = radius;
        // I = 1/2 mr^2
        this.momentOfInertia = 0.5 * mass * (radius ** 2);
        // since a polygon uses bounding radius as it's effective radius, and a circle uses normal radius
        this.sizeMetric = this.radius;


    }

    draw(ctx) {
    ctx.beginPath();
    ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.isAsleep ? "black" : this.color;
    ctx.fill();

    // line to indicate rotation
    ctx.beginPath();
    ctx.moveTo(this.position.x, this.position.y);
    ctx.lineTo(
        this.position.x + Math.cos(this.angle) * this.radius,
        this.position.y + Math.sin(this.angle) * this.radius
    );
    ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();

}

    // Return the bounding coordinates of the ball
    getBounds() {
        return {
            minX: this.position.x - this.radius,
            maxX: this.position.x + this.radius,
            minY: this.position.y - this.radius,
            maxY: this.position.y + this.radius,
        }; // as an object, not an array
    }

    
    // calculates and applies drag force
    handleDrag(airDensity) {
        const speed = this.velocity.magnitude();
        
        if (speed > 0) {
            // 1/2 * drag * circle's drag coefficient * PI r^2 * speed is the formula for drag force
            const dragForce = this.velocity.clone().mult(0.5 * airDensity * circleDragCoefficient * Math.PI * (this.radius ** 2) * speed * dragK);
            this.force.add(dragForce);
        }
    }

    // returns if a point is inside the circle
    containsPoint(point) {
        const diff = point.clone().sub(this.position);
        return diff.dotProduct(diff) <= this.radius * this.radius;
    }
}