# @mikekeegan/dialog-stack

One stack for every dialog on the page. Layers open on top of each other and the ones beneath recede with their names showing, a trail jumps back several layers at once, and teams that don't know about each other can each add a layer without breaking the others.

## Install

```sh
npm install @mikekeegan/dialog-stack
```

```js
import { dialogStack } from '@mikekeegan/dialog-stack';
import '@mikekeegan/dialog-stack/dialog-stack.css';
```

Without a build step, load it from a CDN:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@mikekeegan/dialog-stack/src/dialog-stack.css"
/>
<script type="module">
  import { dialogStack } from 'https://cdn.jsdelivr.net/npm/@mikekeegan/dialog-stack/dist/dialog-stack.js';
</script>
```

## Layers are plain markup

Any element can be a layer. Write it where it belongs, hidden; its first heading names it in the trail and for assistive technology.

```html
<section id="members" hidden>
  <h2>Members</h2>
  …
</section>
```

```js
const members = dialogStack().open(document.getElementById('members'), { owner: 'people' });
```

The stack moves the element into one modal `<dialog>`, adds a bar with the trail and a close button, and puts it back where it was, hidden again, when it closes.

## What the stack decides

- **Flows.** A layer opened by a click or key press inside another layer joins that layer's flow. Closing a layer, from anywhere and even while it's covered, closes the layers its flow opened above it, and nothing else. The stack only knows about the click until the task ends, so a layer opened after an `await` names its flow with `parent`.
- **Urgency.** `urgency: 'now'` (the default) goes on top and takes focus. `urgency: 'polite'` goes to the back of the stack without moving focus, and is simply there once everything in front of it closes.
- **Focus.** Each layer remembers where focus was, so revealing it puts focus back, caret and all. `focus` on `open` or `jumpTo` names a better target. Closing the last layer returns focus to what opened the stack.
- **Unsaved work.** `canClose` is asked before a person closes a layer: Escape, its ×, a click outside, or a jump back past it. Return `false` to keep it open, and open a confirmation in the same flow if you like. Closing it from code doesn't ask.
- **Clicks.** A covered layer's edge jumps back to it, and its × closes it with its flow. A layer waiting at the back can be dismissed with its ×, but clicking it never jumps, so it can't throw away the work in front of it. The second click of a double-click is ignored, so it can't close what the first one opened or press something in it.
- **Back.** Back closes the top layer, like Escape, and asks `canClose` first. On Android it arrives as the dialog's close request. Elsewhere the stack keeps one history entry while it's open, with the same URL and state, and takes it back when the stack closes another way, so Back after that leaves the page as usual.
- **The rest.** Escape closes only the top layer. Covered layers and the page are inert. The page doesn't scroll or shift underneath. Opening a layer that's already open does nothing.

## API

```ts
const stack = dialogStack(); // the page's <dialog-stack>, created on first use

const layer = stack.open(element, { owner, urgency, name, focus, parent, canClose });
layer.close(value); // closes it and what its flow opened above it
await layer.result; // the value it closed with, whoever closed it
layer.open; // false once it's closed
layer.waiting; // true while a polite layer waits at the back

stack.jumpTo(layer, { focus }); // closes everything above it, in one motion
stack.close(layerOrElement, value);
stack.closeAll();
stack.layers; // bottom first
```

## In React

```tsx
import { DialogLayer } from '@mikekeegan/dialog-stack/react';

<DialogLayer open={open} owner="people" onClose={() => setOpen(false)}>
  <h2>Members</h2>
</DialogLayer>;
```

`onClose` hears about every close: the close button, Escape, a jump back, or the flow it belongs to closing. `canClose` works as it does on `open`. A `DialogLayer` rendered inside another closes when that one does, since it unmounts.

## Text in other languages

The stack has four strings of its own: the stack's name for screen readers, the close button, the trail and the waiting note. Set them on `<dialog-stack>`:

```html
<dialog-stack
  label="Fenêtres"
  close-label="Fermer"
  trail-label="Fenêtres ouvertes"
  waiting-label="{count} en attente : {names}"
></dialog-stack>
```

## Testing

`dialogStackDom(element)` and `dialogStackPlaywright(locator)` answer the same questions: `layers`, `waiting`, `trail`, `jumpTo`, `close` and `escape`.

## Theming

Override the `--dialog-stack-*` custom properties on `dialog-stack`. They default to the semantic tokens in `@mikekeegan/tokens`, and to system colors on a page without them.

| Property                                                                                | What it changes                               |
| --------------------------------------------------------------------------------------- | --------------------------------------------- |
| `--dialog-stack-top`, `-width`                                                          | Where the top layer sits, and how wide it is. |
| `--dialog-stack-step`, `-scale-step`                                                    | How far each layer beneath recedes.           |
| `--dialog-stack-background`, `-color`, `-muted`, `-accent`, `-focus`, `-border`, `-dim` | Colors.                                       |
| `--dialog-stack-backdrop`, `-shadow`, `-radius`, `-padding`, `-gap`                     | The backdrop and each layer's shape.          |
| `--dialog-stack-duration`, `-easing`, `-stagger`                                        | Motion. Off under `prefers-reduced-motion`.   |

For anything else, select `[data-stack-layer]`, `[data-part='bar']` or `[data-part='close']`. Component styles are in `@layer mikekeegan`, so a plain selector wins.
