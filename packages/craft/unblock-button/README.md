# @mikekeegan/unblock-button

A button that can't be disabled without saying why, and that always does something when pressed: it moves focus to the field that blocks it, or offers an action that fixes the problem.

## Install

```sh
npm install @mikekeegan/unblock-button
```

```js
import { defineUnblockButton } from '@mikekeegan/unblock-button';
import '@mikekeegan/unblock-button/unblock-button.css';

defineUnblockButton();
```

Without a build step, load it from a CDN:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@mikekeegan/unblock-button/src/unblock-button.css"
/>
<script
  type="module"
  src="https://cdn.jsdelivr.net/npm/@mikekeegan/unblock-button/dist/unblock-button.js"
></script>
```

## In plain HTML

Wrap a normal button. With JavaScript off, it's just the button.

```html
<!-- In a form, it reads the form's own validation: no attributes needed. -->
<form>
  <label for="name">Full name</label>
  <input id="name" required />
  <unblock-button><button>Submit</button></unblock-button>
</form>

<!-- Blocked by a field. -->
<unblock-button disabled-reason="Add a title to publish." disabled-fix="#title">
  <button type="button">Publish</button>
</unblock-button>

<!-- Blocked by something elsewhere: offer a link or an action. -->
<unblock-button
  disabled-reason="Only owners can delete this project."
  disabled-action="Ask an owner for access"
  disabled-action-href="/access"
>
  <button type="button">Delete project</button>
</unblock-button>
```

Without `disabled-action-href`, pressing the action fires a `disabled-action` event on the element.

## In React

```tsx
import { UnblockButton } from '@mikekeegan/unblock-button/react';

<UnblockButton disabled={{ reason: 'Add a title to publish.', fix: titleRef }}>
  Publish
</UnblockButton>;

<UnblockButton
  disabled={{
    reason: 'Publishing is paused until 3 PM.',
    action: { label: 'Notify me', onPress: notify },
  }}
>
  Publish
</UnblockButton>;
```

A reason without `fix` or `action` doesn't type-check, and the element logs an error for it in the browser.

## Text in other languages

Every word it shows comes from you, except two English defaults you can replace:

- **The count of what's left** (`{count} things left`). Set `disabled-remaining`, and a version per plural form if your language needs one, chosen by the page's `lang`:

  ```html
  <unblock-button
    disabled-remaining="Zostało {count} pól"
    disabled-remaining-few="Zostały {count} pola"
  ></unblock-button>
  ```

  In React: `remaining="Faltan {count} cosas"` or `remaining={{ few: '…', other: '…' }}`.

- **A field's reason inside a form.** If the field has `aria-errormessage`, that element's text is used. Otherwise it's the field's label and the browser's message, which is in the browser's language, not the page's. `setCustomValidity()` replaces the browser's message.

## Testing

`unblockButtonDom(element)` and `unblockButtonPlaywright(locator)` answer the same questions: `isUnavailable`, `reason`, `press`, `action`, `pressAction` and `dismiss`.

## Theming

Override the `--unblock-button-*` custom properties. They default to the semantic tokens in `@mikekeegan/tokens`, and to system colors on a page without them.

The action in the panel is a button (or a link, with `disabled-action-href`) you style the same way:

```css
#renew {
  --unblock-button-action-background: transparent;
  --unblock-button-action-color: var(--brand);
  --unblock-button-action-border: var(--brand);
  --unblock-button-action-radius: 999px;
}
```

| Property                                                                                                | What it changes                                |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `--unblock-button-action-background`, `-action-color`, `-action-border`                                 | The action's colors. Defaults to the accent.   |
| `--unblock-button-action-radius`, `-action-padding`, `-action-font-weight`                              | Its shape and weight.                          |
| `--unblock-button-panel-background`, `-panel-color`, `-panel-border`, `-panel-radius`, `-panel-padding` | The panel the action sits in.                  |
| `--unblock-button-caret-size`                                                                           | The caret that points the panel at the button. |

For anything else, select `unblock-button [data-part='action']` or `[data-part='panel']`. Component styles are in `@layer mikekeegan`, so a plain selector wins.
