---
title: 'Sports parity'
summary: 'Finds a chain of wins linking every team in a league, updated live from real scores.'
published: 2026-12-08
url: 'https://parity.mikekeegan.com'
code: 'https://github.com/mkeegan27/sports-parity'
stack: ['React', 'Pixi.js (WebGL)', 'Web Workers', 'Cloudflare Workers and KV']
screenshot:
  src: './images/sports-parity.png'
  alt: 'The 2026 NFL circle of parity: all 32 teams in a ring, each pointing to a team it beat, closed in week 10.'
thumbnail: './images/sports-parity-ring.png'
---

A circle of parity, or circle of suck, is a loop through every team in a league where each team beat the next one. In graph terms, it's a Hamiltonian cycle in the directed graph of wins. The app shows how close this NFL season is to closing the circle, which upcoming games could close it, and lets you play out scenarios to see how it could form.

## Why I built it

The circle of parity has always interested me, and I wanted to visualize it over the years. I think people overestimate the gap between good and bad NFL teams. They're all professional players, and every team has a chance.

I also wanted something targeted and focused that still had some cool pieces: the math, the Web Worker, the canvas visualization, and the simulation. My friends checked it out right before this year's circle closed. Next season, it'll be polished and ready to track from week one.

## Fitting 32 teams on one screen

This was the hardest call. Thirty-two teams doesn't sound like a lot, but as a circle it doesn't really fit on the screen. So I added a zoomed-in view that follows the chain team by team, and a week-to-week stepper that shows how the circle changes.

What surprised me is how hard it is to fit all the data I want on a small screen, and even on a laptop. If I started over, I'd plan around the fact that a circle puts the relevant data on the outside, at the edges of the view. The middle is fairly empty right now. It has lines for the other games, but those aren't very useful or interesting, so there's room to use that space better.

I'd also like to show the circle's progression in one view, without stepping through weeks. That will take some thought.

## The same answer for everyone

Pixi.js draws the ring in WebGL, and an HTML overlay gives keyboard and screen reader users the same teams and wins. The goal is to communicate what everyone else sees: ring or no ring, and why. Nobody actually wants to hear 32 teams read out. If they do want the detail, they want to go team by team, and that's what the zoomed-in view is for.

Pixi loads after the page, and reduced motion is respected live, not just on load.

## The search

Finding a circle through every team is NP-hard in general, but with 32 teams and strong pruning, it takes milliseconds. Working out the soonest the circle could close is harder. Across every week of every NFL season since 1999, that search has a median of 12 ms, but some weeks take seconds. It runs in a Web Worker, so the ring stays smooth while it works, and making it faster is on the list before next season.

In the future, I'll move the search to the server to precompute the circle for the initial load. Right now it's a little too expensive for Cloudflare's free plan, so I just run it in a Web Worker, but it's definitely something that doesn't need to be computed per-person.

## Live scores on a free plan

A Cloudflare Worker checks ESPN's public scoreboard every five minutes during games and keeps the result in Workers KV. The free plan allows about 10 ms of CPU per run, so it validates only the games that changed, not the whole season. Open pages poll a small file and refetch the season only when something changes.

## A second league

I added the Premier Lacrosse League partly to prove the core really was league-agnostic, and partly because I like the PLL a lot. ESPN labels every PLL game "regular season," so the shape of each season decides which games count as the Championship Series, the regular season, and the playoffs.

## Testing

Past seasons come from nflverse, so the algorithms are tested against real schedules, not just fixtures. Playwright and axe run end to end in CI, and a gzip size budget fails the build if the bundle grows.

Some things got pushed down the road, like richer views of how teams relate to each other. Adding more data, shown in an intuitive way, is the fun challenge from here.

The code is on [GitHub](https://github.com/mkeegan27/sports-parity).
