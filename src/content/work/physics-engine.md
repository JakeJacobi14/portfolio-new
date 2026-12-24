---
title: Physics engine
slug: physics-engine
year: "2026"
role: Solo developer
team: Personal project
stack: [JavaScript, HTML5 Canvas]
summary: A 2D rigid-body physics engine written from scratch in JavaScript, with rotation, friction and polygon collisions for hundreds of objects at a smooth 60 fps.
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

## What I did

- Detected collisions with the Separating Axis Theorem for circles and any convex polygon, using edge clipping to find exact contact points and penetration depths.
- Resolved collisions with impulses, a moment of inertia for each shape, and Coulomb friction with separate static and dynamic coefficients.
- Kept it fast with a bounding-radius check that skips far-apart pairs before any expensive math, and a hybrid spatial hash that puts small objects in a grid and checks large or static ones separately.
- Kept stacks stable by splitting each frame into 8 substeps with 5 solver iterations each. This stopped jitter, sinking, and objects gaining energy from nowhere. The spatial hash was the hardest part of the project.
- Started implementing sleeping bodies, so resting objects could skip the physics until something hits them, but never finished. That would be the next thing I implement.
- Built a sandbox around the engine for spawning, dragging, inspecting and deleting objects. You can pin objects in place and adjust size, mass, bounciness, friction, angle, air resistance and time scale.
- Learned techniques from Wikipedia and YouTube.

## Benchmarks

<figure class="benchmark">
  <picture>
    <source media="(max-width: 560px)" srcset="/work/benchmarks/mobile/physics-speed.svg" />
    <img src="/work/benchmarks/desktop/physics-speed.svg" alt="Median physics step time at 1,000 circles dropped from 154.29 ms to 19.23 ms." loading="lazy" />
  </picture>
  <figcaption>At 1,000 circles, the grid cut median physics step time from 154.29 ms to 19.23 ms, an 8.02× speedup.</figcaption>
</figure>

<figure class="benchmark">
  <picture>
    <source media="(max-width: 560px)" srcset="/work/benchmarks/mobile/physics-pairs.svg" />
    <img src="/work/benchmarks/desktop/physics-pairs.svg" alt="Checks avoided increased from 71.30% at 100 circles to 99.55% at 5,000." loading="lazy" />
  </picture>
  <figcaption>At 5,000 circles, the grid skipped 99.55% of checks and kept all 325 overlapping pairs across five test snapshots. The check counts include the four walls.</figcaption>
</figure>

## Result

- A working engine that runs hundreds of rotating circles, squares and triangles at a smooth 60 fps in the browser, and about 1,000 at 30 fps, with no physics library.
- My favorite part is the behavior I never wrote directly. Piles settle and shapes funnel through gaps purely because of the collision rules.
- It's one of the most technical projects I've built, and it drew on years of earlier work in Unity and Pygame.

## What I'd change

I'd design for polygons from the start. The engine was built around circles, so adding polygons
meant reworking collision detection. After sleeping bodies, I'd add springs and joints, and eventually I'd like to
grow it into a small game engine.
