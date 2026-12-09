# @mikekeegan/sr-captions

Wrap a demo, and captions show roughly what a screen reader would say as someone uses it: where focus lands, what changes, and what the page announces. Words light up at speaking pace, and a caption that focus cuts short is marked as cut off. It's an approximation; see [WHY.md](./WHY.md).

## Install

```sh
npm install @mikekeegan/sr-captions
```

```js
import { defineSrCaptions } from '@mikekeegan/sr-captions';
import '@mikekeegan/sr-captions/sr-captions.css';

defineSrCaptions();
```

Without a build step, load it from a CDN:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@mikekeegan/sr-captions/src/sr-captions.css"
/>
<script
  type="module"
  src="https://cdn.jsdelivr.net/npm/@mikekeegan/sr-captions/dist/sr-captions.js"
></script>
```

## In plain HTML

```html
<link rel="stylesheet" href="sr-captions.css" />
<script type="module" src="sr-captions.js"></script>

<sr-captions speak>
  <form>…the demo…</form>
</sr-captions>
```

The page loads a small element that reserves the captions' space, so nothing shifts. The engine that works out what to say loads when the demo comes near the screen or someone uses it.

## Attributes

| Attribute                                                                                                      | What it does                                                                         |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `speak`                                                                                                        | Adds a button that reads captions aloud with the browser's voice. Off until pressed. |
| `rate`                                                                                                         | Words a minute. Defaults to 200.                                                     |
| `text-label`, `text-approximate`, `text-speak`, `text-hint`, `text-announcement`, `text-alert`, `text-cut-off` | Replace the interface text. The spoken words themselves can't be changed.            |

Each caption is kept on `element.transcript` and fires an `sr-captions-say` event with `{ kind, text }`. `kind` is `focus`, `change`, `polite` or `assertive`.

## In React

```tsx
import '@mikekeegan/sr-captions/sr-captions.css';
import { SrCaptions } from '@mikekeegan/sr-captions/react';

<SrCaptions speak onSay={(caption) => console.log(caption)}>
  <Demo />
</SrCaptions>;
```

## Theming

Override `--sr-captions-bg`, `-ink`, `-muted`, `-accent`, `-accent-ink`, `-radius` and `-font`. `--sr-captions-min` and `--sr-captions-demo-min` set the widths at which the captions move from beside the demo to under it.

## Testing

`srCaptionsDom(root)` for Vitest and `srCaptionsPlaywright(locator)` for Playwright return the same API: `lines()`, `latest()`, `latestOf(kind)` and `toggleSpeech()`.
