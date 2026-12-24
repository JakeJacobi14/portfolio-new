---
title: EVC go-kart vision
slug: evc-go-kart-vision
year: "2025–26"
role: Computer Vision Team
team: Electric Vehicle Club (EVC), Purdue University
stack: [Python, OpenCV]
summary: I worked on the computer vision team for Purdue’s autonomous go-kart. We qualified fastest and won the 2026 AKS US National Grand Prix.
links: []
cover: ./images/evc-go-kart-vision-cover.jpg
coverAlt: "Teammates crowded around the go-kart in the shop, wiring exposed, one testing the electronics with bench equipment set on the frame."
order: 1
---

## When half the track disappears

On a sharp turn, one edge of the track can leave the camera’s view. That’s exactly when the kart needs to know where the road goes next.

I was one of three people on the computer vision team in Purdue’s Electric Vehicle Club. Our job was to turn the camera feed into track measurements that another team could use to plan the racing line.

## From pixels to a steering decision

I used Python and OpenCV to filter the image by color, detect edges and warp the camera view into a top-down perspective. From there I fit lines along the track and reported the angle to each side.

The top-down view made a useful constraint easier to apply. The two edges converge in the camera image, but the track itself has a known width. When only one side was visible, I used that width and the visible edge to estimate the other side.

I optimized the pipeline to run in real time on the kart’s Jetson. We shared the codebase across teams using Git and Docker.

## Race day

Our kart qualified first with a 1:03 lap and finished first out of nine teams from the US and Canada at the 2026 Autonomous Karting Series US National Grand Prix.

## What I’d change

I’d work more closely with the team planning the racing line. I’d especially want to see how they use an estimated edge in a tight turn and whether it would help to flag which side the camera actually saw.
