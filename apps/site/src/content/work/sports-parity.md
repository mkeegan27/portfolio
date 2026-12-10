---
title: 'Sports parity'
summary: 'Finds a chain of wins linking every team in a league, updated live from real scores.'
published: 2026-12-08
url: 'https://parity.mikekeegan.com'
---

<!-- Draft for Mike to rewrite in his own words. The facts come from the sports-parity README. -->

A circle of parity is a loop through every team in a league where each team beat the next one. In graph terms, it's a Hamiltonian cycle in the directed graph of wins. The app shows how close this NFL season is to closing the circle, which upcoming games could close it, and lets you play out scenarios to see how it could form.

## How it works

- **The hard search runs off the main thread.** Finding a circle through every team is NP-hard in general, but with 32 teams and strong pruning it takes milliseconds. Working out the soonest the circle could close can take up to a second, so that runs in a Web Worker and the ring stays smooth while it works.
- **The ring is WebGL, with HTML on top.** Pixi.js draws the ring, and an accessible overlay gives keyboard and screen reader users the same teams and wins. Pixi loads lazily, and reduced motion is respected live, not just on load.
- **Scores update on their own.** A Cloudflare Worker checks ESPN's public scoreboard every five minutes during games, validates what changed, and keeps the result in Workers KV. Open pages poll a small file and refetch the season only when something changes.
- **Past seasons come from nflverse**, so the algorithms are tested against real schedules, not just fixtures.
- **CI holds the line.** Playwright and axe run end to end, and a gzip size budget fails the build if the bundle grows.

The code is on [GitHub](https://github.com/mkeegan27/sports-parity).
