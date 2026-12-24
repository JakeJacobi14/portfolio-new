export class Vector2 {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }

    add(other) {
        this.x += other.x;
        this.y += other.y;
        return this;
    }

    sub(other) {
        this.x -= other.x;
        this.y -= other.y;
        return this;
    }

    mult(n) {
        this.x *= n;
        this.y *= n;
        return this;
    }

    magnitude() {
        return Math.sqrt((this.x ** 2) + (this.y ** 2));
    }

    normalize() {
        let magnitude = this.magnitude();
        if (magnitude === 0) return this; // don't want to divide by 0
        this.x /= magnitude;
        this.y /= magnitude;
        return this;
    }

    dotProduct(other) {
        return (this.x * other.x) + (this.y * other.y);
    }

    // static so it can be run on any two vectors
    static crossProduct(a, b) {
        return a.x * b.y - a.y * b.x;
    }

    clone() {
        return new Vector2(this.x, this.y);
    }

    // x' = xcos(a) - ysin(a)
    // y' = xsin(a) + ycos(a)
    rotate(a) {
        const rx = this.x * Math.cos(a) - this.y * Math.sin(a);
        const ry = this.x * Math.sin(a) + this.y * Math.cos(a);

        this.x = rx;
        this.y = ry;
        return this;
    }

    toString() {
        return `{ ${this.x}, ${this.y}}`;
    }


}