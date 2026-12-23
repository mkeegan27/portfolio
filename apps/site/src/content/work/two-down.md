---
title: '2 Down'
summary: 'A daily word puzzle for two.'
published: 2026-12-28
url: 'https://2down.mikekeegan.com'
code: 'https://github.com/mkeegan27/two-down'
stack: ['Preact', 'TypeScript', 'WebSockets', 'Cloudflare Workers and Durable Objects']
screenshot:
  src: './images/two-down.png'
  alt: 'Three phone screens from a sample game: spelling the hint POLISH for a partner whose word is DOLPHIN, guessing HARVEST from the partner’s hints, and the results screen with both words solved in 5 turns.'
thumbnail: './images/two-down-turn.png'
---

## Why I built it

My wife and I play daily games every morning and love to compare answers. I wanted to build something that felt cooperative and satisfying, so that we could literally play together. I also knew that she would be the perfect playtester for a word game.

## How it plays

You each have a secret word, and you can't see yours. Your partner holds its letters, mixed with a few decoys, and you hold theirs. You help each other by spelling hints from those letters. Their hints light up your word, and yours light up theirs. You solve both or neither.

## Finding the game

The name 2 Down comes from an earlier idea that was closer to Bananagrams, hence the crossword reference, but I ended up simplifying down to this idea. I want to keep playing around with different game designs to find the perfect mix of difficulty and that rewarding feeling you get after solving a hard puzzle or keeping a streak alive.

## Tiles that feel real

From a design perspective, I wanted the tiles to feel real and closer to skeuomorphic than some other word games, so I gave them a little 3D feel and some animations. I wanted every animation to feel intentional and to communicate something (submission, conclusion, etc) instead of just "busy", but I also wanted a minimal number of things on the screen with a maximalist interactivity feel.

The letters going straight after being askew shows a submission. The letters in the keyboard moving around shows the intentionality behind a limited set when giving a hint. The letters flying from the keyboard to the board show that they are used like tiles. The hints coming out of the clue show where the hinted letters come from and emphasize them all coming together.

The animation on typing is there to give the feel of playing a physical board game, but it's also fast enough to avoid feeling like a chore. I wanted the speed of regular typing with the feeling of blocks actually moving. So the regular interface operations, like typing and backspacing, take precedence, but the animation happens as a side effect. While you're typing, there's never any waiting for an animation.

## The two-player server

I wanted to hold co-op games both async and at the same time. I wanted responsiveness for games happening while sitting across from each other so we can celebrate together in real time.

The server hosts the "room" for the game, checking that the hints are real words and acting as the source of truth while only giving each player the information they're supposed to see. It works live and async, so it supports multiple playstyles. When I play live with my wife, the WebSocket connection makes our moves feel instant to the other player and it feels like we're playing a physical game with each other.

## Making the puzzles

My first instinct for this format was that using words longer than Wordle's meant there were more opportunities for really long hint words that use a lot of the same letters. So I wanted to choose the decoy letters so that wasn't possible.

It's both a help and a hindrance: it helps you help your partner to narrow down the options for letters to use in their word, but it also restricts the words you can build and forces you to get creative. It's a little bit of Scrabble influence in a Wordle-inspired game, with a dash of computer algorithms to avoid any obvious gimmes.

The algorithm generates the decoy letters for each puzzle by trying to make every possible word in the acceptable list and seeing which ones are obvious gimmes, like only a letter or two off from the target word. Then it chooses not to give the decoy letters that make those gimmes possible. For example, HARVEST never gets a D, because that would spell HARDEST. It also makes sure that a sizable number of hint words are possible to form, so that the decoy letters aren't useless.

## Built to be reused

I'm hoping to establish most of the assets (the component library, the game engine, the co-op back end, etc) with this game in a reusable way so that I can quickly iterate and experiment with different formats.

## What I learned from people playing

My family has been great playtesters, pointing out sources of confusion after going in blind. I've tried to keep the UI clean and focused while adding in some guidance for the spots that tripped them up.

## What's next

Next up I want to look at balancing by making the game easier or harder, depending on user feedback, to keep it interesting. Do you really need to see your partner's word, if you have a limited set of letters so your hint is guaranteed to reveal some info? Would it be too easy to allow wildcard blocks, like in Scrabble? Or allow spacing a word out to get the letters at the end of a 7-letter word by only using a 5-letter word? There's a lot of different twists that I want to try out from a technical perspective, but I need to see how they would work in real games first.
