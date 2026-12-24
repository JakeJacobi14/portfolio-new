---
title: Chess engine
slug: chess-engine
year: "2024"
role: Solo developer
team: Personal project
stack: [C#, Unity]
summary: A chess bot I built in Unity after a friend challenged me to write the rules from scratch. I ended up rewriting the board to make search practical.
links:
  - { label: demo, url: "https://jakejacobi.itch.io/chess" }
  - { label: github, url: "https://github.com/JakeJacobi14/Chess-Engine-and-Bot" }
cover: ./images/chess-engine-cover.jpg
coverAlt: "The chess engine in an AI-vs-AI game, with the time, evaluation (-4.89) and last move (b4) beside the board."
order: 4
---

## Could it play a legal game?

A friend challenged me to build chess from scratch. Getting a game on screen was one milestone. Figuring out whether I’d missed a legal move somewhere was harder.

I used a test called perft. Starting from a known position, the engine generates every legal move, plays each one, and repeats the process for the other side. I compared the number of paths at each depth with known totals. A mismatch meant I had a rules bug, even if a game looked fine on screen.

## A board the bot could search

The first board was an 8 × 8 grid of Unity GameObjects. I rewrote it as a flat array of 64 squares so I could explore positions without moving objects around the scene. The example below numbers the squares from a1. Pick a square to see where it lands in memory.

<div class="board-demo">
  <div class="squares" aria-label="Choose a chess square" role="group"></div>
  <div><output aria-live="polite"></output><p>Each row takes eight slots. Move one file right to add one, or one rank up to add eight.</p></div>
</div>

I designed the rewrite around the awkward moves. Castling moves two pieces in one turn. En passant removes a pawn from a square the capturing pawn never lands on. The search has to undo both operations exactly before it tries another move.

## From random moves to six versions

![Playing against the engine in class with its evaluation and best move on screen.](./images/chess-engine-class.jpg)

The first version picked a random legal move. I added piece values, then minimax so the bot had to consider what its opponent could do in reply. Alpha-beta pruning let it stop exploring a branch once it knew the other player could force a worse outcome than a move it already had.

The tricky part was deciding when to stop. If the last move in a search takes a queen, the position looks great until the opponent takes mine back. Quiescence search lets the bot play out exchanges before scoring the board.

<video controls muted playsinline preload="none" width="1920" height="1080" poster="/work/chess-engine-timelapse-poster.jpg" aria-label="Time-lapse of me writing the engine: move generation code in VS Code, alternating with test games on the board in Unity.">
  <source src="/work/chess-engine-timelapse.mp4" type="video/mp4" />
</video>

Later versions added piece-square tables, king safety, an opening book and deeper endgame search. Sebastian Lague’s videos and the Chess Programming Wiki were especially helpful.

## Playing against it

The [playable version](https://jakejacobi.itch.io/chess) beats me. I’d put it around 1400 Elo based on informal games against friends, online players and other bots. I haven’t measured that in a rated tournament.

I’ve shared the game with friends at Purdue and back home. On a trip to Nepal, I also got to watch someone at an orphanage we visited play against it. That’s one of my favorite memories of the project.
