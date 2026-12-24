---
title: Jarvis voice assistant
slug: jarvis
year: "2025–26"
role: Co-developer
team: Personal project with my friend Frank
stack: [Python, JavaScript, MQTT, Whisper, FFmpeg]
summary: A voice assistant my friend Frank and I built for our living room. It runs on an old computer and controls the lights, TV, AC and Sonos.
links:
  - { label: github, url: "https://github.com/JakeJacobi14/jarvis" }
cover: ./images/jarvis-cover.jpg
coverAlt: "The Jarvis control panel: an animated face labeled listening, green status pills for each service, a short transcript where Jarvis turns on the lights and gives the weather, and buttons to start, stop, clip 30 seconds or take a photo."
order: 5
---

## The living room setup

Frank and I worked on Jarvis for a few months, put it down, then picked it back up the next summer. By the time school started, we had an old computer in the living room listening for “Hey Jarvis.”

Frank handled most of the hardware, including the infrared transmitters and receivers. I wrote most of the software and connected the services. We can use the same controls from a phone, where the dashboard shows what Jarvis heard and which services are running.

## “Turn the lights warmer”

The wake word starts a recording. Once the speech service has a transcript, it publishes the text over MQTT. The first decision my code makes is whether it already knows how to handle the request.

For “make the lights warmer,” the lights handler can send the adjustment directly. There’s no reason to wait for a language model. For an open question, the model streams its answer back, and the speech service can start reading the first sentence while the next one is still coming in.

We use Groq and Cartesia for the hosted setup. MQTT also lets me swap in local services like Whisper, Ollama and Kokoro. One of my favorite commands is “clip that.” It saves the previous 30 seconds of camera footage and audio with FFmpeg.

## Timing a command

To test the local path, I recorded eight lighting phrases with two synthetic voices and replayed each clip five times. I replaced the light controller with a stand-in that returned the exact settings it received. That let me check, for example, that “make the lights brighter” actually requested a brightness increase.

<figure class="benchmark">
  <picture>
    <source media="(max-width: 560px)" srcset="/work/benchmarks/mobile/jarvis-lighting.svg" />
    <img src="/work/benchmarks/desktop/jarvis-lighting.svg" alt="80 synthetic lighting trials. Median latency was 225.4 ms and the 95th percentile was 232.6 ms." loading="lazy" />
  </picture>
  <figcaption>Each dot is one replay, from decoded audio to a simulated device acknowledgment. All 80 returned the expected action and settings.</figcaption>
</figure>

## The timer that stopped too early

The first timer around Whisper suggested that transcription took about two milliseconds. The call had returned a Python generator. Most of the work happened later, when the code read the words out of it.

In the benchmark I timed the whole transcript. On the same 112 clips, the median for base.en went from 2.38 ms at the early timestamp to 225 ms when the text was ready.

<figure class="benchmark">
  <picture>
    <source media="(max-width: 560px)" srcset="/work/benchmarks/mobile/jarvis-whisper.svg" />
    <img src="/work/benchmarks/desktop/jarvis-whisper.svg" alt="Tiny.en took 106 ms at the median versus 225 ms for base.en. Word error rates were 5.37% and 4.39%." loading="lazy" />
  </picture>
  <figcaption>The smaller model finished sooner, but made 22 word errors to the larger model’s 18 across 410 reference words.</figcaption>
</figure>

<details>
<summary>What the timings include</summary>
<p>I ran the local tests on an M4 Pro, separate from the living room computer. The lighting test used Whisper base.en, two local MQTT clients, an Aedes broker, the command matcher and the lighting handler. It excludes microphone capture, the end-of-speech delay and the physical lights.</p>
<p>The model comparison used 56 phrases in two synthetic voices, with English recognition, CPU int8, beam size 1 and voice activity detection. These clean recordings don’t tell me how well either model handles a noisy room.</p>
</details>

## What I’d change

I’d document the path of a command before adding more devices. A transcript, an action and a spoken reply can each succeed or fail independently. I’d give them a shared request ID so I could follow one command through the logs.
