# @mikekeegan/explained-button

A button that can't be disabled without saying why, and that always does something when pressed: it moves focus to the field that blocks it, or offers an action that fixes the problem.

Placeholder name; the final name is still to be decided.

## In plain HTML

Load the script and the CSS, then wrap a normal button. With JavaScript off, it's just the button.

```html
<link rel="stylesheet" href="explained-button.css" />
<script type="module" src="explained-button.js"></script>

<!-- In a form, it reads the form's own validation: no attributes needed. -->
<form>
  <label for="name">Full name</label>
  <input id="name" required />
  <explained-button><button>Submit</button></explained-button>
</form>

<!-- Blocked by a field. -->
<explained-button disabled-reason="Add a title to publish." disabled-fix="#title">
  <button type="button">Publish</button>
</explained-button>

<!-- Blocked by something elsewhere: offer a link or an action. -->
<explained-button
  disabled-reason="Only owners can delete this project."
  disabled-action="Ask an owner for access"
  disabled-action-href="/access"
>
  <button type="button">Delete project</button>
</explained-button>
```

Without `disabled-action-href`, pressing the action fires a `disabled-action` event on the element.

## In React

```tsx
import { ExplainedButton } from '@mikekeegan/explained-button/react';

<ExplainedButton disabled={{ reason: 'Add a title to publish.', fix: titleRef }}>
  Publish
</ExplainedButton>;

<ExplainedButton
  disabled={{
    reason: 'Publishing is paused until 3 PM.',
    action: { label: 'Notify me', onPress: notify },
  }}
>
  Publish
</ExplainedButton>;
```

A reason without `fix` or `action` doesn't type-check, and the element logs an error for it in the browser.

## Testing

`explainedButtonDom(element)` and `explainedButtonPlaywright(locator)` answer the same questions: `isUnavailable`, `reason`, `press`, `action`, `pressAction` and `dismiss`.

## Theming

Override the `--explained-button-*` custom properties. They default to the semantic tokens in `@mikekeegan/tokens`.
