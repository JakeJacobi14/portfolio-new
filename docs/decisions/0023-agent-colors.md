# 0023 — A color per agent

**Date:** 2026-12-18
**Status:** accepted

## Context
Every build-in cursor (and its caret, frames and size labels) used `--accent`, the sage
from ADR 0005. I'd stopped liking sage on the cursors. With up to five agents on screen at once,
one color also makes them hard to tell apart.

## Options considered
1. **Swap the accent for one new color** (mist blue, amber or lavender): simplest, keeps
   ADR 0005's single-accent rule, but the agents still look identical.
2. **A color per agent**: five muted colors (mist, amber, lavender, rose, olive), each
   picked to sit with the Night neutrals. More tokens, and a break from "one accent".

## Decision
Option 2. Each agent takes the next of `--agent-1` to `--agent-5` in order, and everything
it draws matches its cursor. Sage stays as `--accent` for links and focus only.

## Why
The concept (ADR 0002) is a crew building the page, so it helps if you can see each one
separately. Keeping the colors muted and at about the same contrast as sage (7.1 to 8.8 on
`--bg`) means they don't get loud.

## Consequences
ADR 0005's one-accent rule now covers the finished page only: the extra colors show up only
while agents are working. Stars never use them. Worth checking later whether five colors look
busy in the hero, where the most agents are on screen at once.
