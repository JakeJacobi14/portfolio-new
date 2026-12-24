---
title: Physics engine
slug: physics-engine
year: "2026"
role: Solo developer
team: Personal project
stack: [JavaScript, HTML5 Canvas]
summary: A JavaScript physics sandbox I built from scratch.
links:
  - { label: demo, url: "https://jakejacobi14.github.io/physics-engine/" }
  - { label: github, url: "https://github.com/JakeJacobi14/physics-engine" }
demo: "https://jakejacobi14.github.io/physics-engine/"
cover: ./images/physics-engine-cover.jpg
coverAlt: "The physics engine's sandbox: hundreds of colored circles, squares and triangles piled up, with sliders for radius, bounciness, friction and mass below."
order: 3
---

## why make a physics engine?

I've spent years working with game engines such as Unity, making a number of games. I took the built-in physics engine for granted, not worrying about having to handle collisions, static objects, or rotations. That changed when one of my projects required deterministic electrostatic attraction between particles, something Unity's default physics engine couldn't guarantee. That was my first time implementing a physics interaction from scratch.

I wanted to see if I could make a complete physics engine with enough capabilities to handle realistic object interactions. It ended up being much harder than I thought it would be. I implemented rigid body collisions, custom convex polygons, static objects, rotational kinematics, and performance optimizations.

<video controls muted playsinline preload="none" width="1662" height="1080" poster="/work/physics-engine-reel-poster.jpg" aria-label="Clips of the physics engine sandbox: piles of colored circles, squares and triangles colliding, shapes funneling through static triangles, and objects stacking on static platforms.">
  <source src="/work/physics-engine-reel.mp4" type="video/mp4" />
</video>

## Where two shapes touch

I started with circles. If the distance between their centers is less than the sum of their radii, they overlap. The line between the centers also gives me the direction to push them apart.

That shortcut disappears with a square. Two corners can meet, or an entire edge can land flat. For convex polygons I project both shapes onto the normals of their edges. A gap on any one axis rules out a collision. If they overlap on every axis, I clip the edges to find the contact points.

Those points explain the spin in the sandbox. An impulse through the center of mass changes the object’s velocity. Move the point of impact off center and the same impulse can change its rotation too.

## Which pairs are worth checking?

With 1,000 circles, checking every circle against every other one means 499,500 pairs before I even count the walls. The engine splits a step into eight smaller updates and runs the collision solver five times per update. A lot of that time goes into proving that two objects on opposite sides of the screen are still nowhere near each other.

I put small bodies into a grid. Each one looks in its own cell and the eight surrounding cells. I check large and static bodies separately so that one long platform doesn’t force the whole grid to use enormous cells.

<figure class="benchmark">
  <picture>
    <source media="(max-width: 560px)" srcset="/work/benchmarks/mobile/physics-speed.svg" />
    <img src="/work/benchmarks/desktop/physics-speed.svg" alt="Median physics step time at 1,000 circles dropped from 154.29 ms to 19.23 ms." loading="lazy" />
  </picture>
  <figcaption>At 100 circles the two methods were close. At 1,000, the same solver ran 8.02× faster with the grid.</figcaption>
</figure>

## Did the grid miss anything?

For this test I froze the simulation and checked every pair of circles by distance. Then I compared that list of overlaps with the pairs the grid had sent to the solver.

<figure class="benchmark">
  <picture>
    <source media="(max-width: 560px)" srcset="/work/benchmarks/mobile/physics-pairs.svg" />
    <img src="/work/benchmarks/desktop/physics-pairs.svg" alt="Checks avoided increased from 71.30% at 100 circles to 99.55% at 5,000." loading="lazy" />
  </picture>
  <figcaption>Across five snapshots at 5,000 circles, the grid kept all 325 overlapping circle pairs. The check counts include the four walls.</figcaption>
</figure>

<details>
<summary>How I ran the tests</summary>
<p>I used Node.js on an M4 Pro with a fixed 1/60-second step and no drawing. I ran both methods on five matching starting scenes per size, with 10 warmup steps and 30 timed steps per scene. The arena grew with the number of circles to keep density roughly constant.</p>
<p>The overlap check used separate snapshots after 30 steps. It covers circular bodies in those scenes. Dense piles, polygons and the browser’s drawing time can all change the result.</p>
</details>

## What I’d build differently

I’d start with polygons. Adding them meant revisiting almost every assumption I’d made about circles. I’d also like to add springs and joints so I can connect the pieces into something like a suspension system.
