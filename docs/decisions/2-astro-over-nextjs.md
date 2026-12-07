# 2. Astro over Next.js

- Status: Accepted
- Date: 2026-12-05

## Context

The site is mostly static and meant to be as simple as possible. It needs to load fast, so a visit should load minimal JS. Not much of it is interactive apart from the component demos, and those can be isolated. The main part will always be a simple home base that represents my work.

## Decision

Build the site with Astro, using React islands for the component demos.

## Why not the alternatives

- **Next.js:** overkill for a simple static site. The fun apps I build can use Next.js where interactivity matters, but I want this portfolio to be as lightweight as possible.

## Consequences

Astro is less applicable to my day-to-day work, which is mostly React. Using it here is a fun experiment, and it lets me compare it side by side with the stack I know better.

If the site grows, I'd consider Next.js. More likely, I'd split those parts out into their own demo apps instead.
