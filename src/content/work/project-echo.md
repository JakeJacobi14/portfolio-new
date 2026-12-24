---
title: Project ECHO
slug: project-echo
year: "2026"
role: Software Lead
team: Three-person agricultural UAV research team, Purdue University
stack: [Python, OpenCV]
summary: I lead software on a three-person Purdue research team building a drone to map crop fields. Our first prototype estimates plant coverage from RGB photos.
links: []
model:
  src: /models/project-echo.glb
  alt: "A 3D model of the Project ECHO survey drone: a quadcopter on a cross-shaped frame, with four motors and propellers and a GPS mast and two boxes mounted on top."
  credit: { name: Campbell Downs, url: "https://campbelldowns.com/work/project-echo.html" }
order: 2
---

## What can we learn from a regular camera?

Our first software question was how much we could measure with an ordinary RGB camera. A multispectral camera would give us more information, but it would also take up more of our budget.

I built a Python and OpenCV prototype that uses pixel color to estimate how much of an image plants cover. I’ve tested it on thousands of crop images from public and private datasets. Coverage is a useful starting point, but two overlapping plants can look like one large plant. Counting individual plants is a separate problem.

## From one photo to a field

I designed the flight and imaging pipeline around overlap. The plan is to map the field with GPS, generate a flight path and take photos at regular intervals. Features shared between neighboring photos will help us align them and reconstruct the field in 3D.

That ties the software to the aircraft. If the drone flies faster at the same camera interval, consecutive photos cover less of the same ground. We have to choose those settings together.

## The team and the hardware

I lead software alongside an aerospace engineering student and an electrical engineering student. Purdue’s agriculture department began supporting us in fall 2026. We won a $500 Purdue research grant, secured $5,000 in research funding with our faculty advisors and received about $200,000 in donated aerospace hardware.

## Where we are now

The coverage prototype works on existing images. We’re still bringing the flight controller, mapping software and analysis tools together under the aircraft’s weight and budget limits. The next test is whether the images we capture ourselves give us enough overlap for the reconstruction.
