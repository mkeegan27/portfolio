// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import {
  actionEvent,
  defineExplainedButton,
  explainedButtonDom,
  type ExplainedButtonElement,
} from '../src/index';

beforeAll(defineExplainedButton);

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

// Parsing can connect the element before its button exists, so let it settle like a page load.
async function render(html: string) {
  document.body.innerHTML = html;
  await new Promise((resolve) => setTimeout(resolve));
  const root = document.querySelector<ExplainedButtonElement>('explained-button');
  if (!root) throw new Error('No <explained-button> in the markup');
  return { root, button: explainedButtonDom(root) };
}

function type(id: string, value: string) {
  const field = document.getElementById(id) as HTMLInputElement;
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('with a reason and a field to fix', () => {
  const markup = `
    <label for="title">Title</label><input id="title">
    <explained-button disabled-reason="Add a title to publish." disabled-fix="#title">
      <button type="button">Publish</button>
    </explained-button>`;

  test('tells assistive technology why the button is unavailable', async () => {
    const { root, button } = await render(markup);
    expect(await button.isUnavailable()).toBe(true);
    expect(await button.reason()).toBe('Add a title to publish.');
    const ids = root.querySelector('button')?.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toContain(
      'Add a title to publish.',
    );
  });

  test("doesn't run the button's own click handlers", async () => {
    const { root, button } = await render(markup);
    const onClick = vi.fn();
    root.querySelector('button')?.addEventListener('click', onClick);
    await button.press();
    expect(onClick).not.toHaveBeenCalled();
  });

  test('moves focus to the field when pressed', async () => {
    const { button } = await render(markup);
    await button.press();
    expect(document.activeElement?.id).toBe('title');
  });

  test('becomes available when the reason is removed', async () => {
    const { root, button } = await render(markup);
    root.removeAttribute('disabled-reason');
    expect(await button.isUnavailable()).toBe(false);
    expect(await button.reason()).toBe('');
    expect(root.querySelector('button')?.hasAttribute('aria-describedby')).toBe(false);
  });

  test('keeps descriptions the page already set', async () => {
    const { root } = await render(
      markup.replace('type="button"', 'type="button" aria-describedby="hint"'),
    );
    const ids = root.querySelector('button')?.getAttribute('aria-describedby')?.split(' ');
    expect(ids?.[0]).toBe('hint');
    root.removeAttribute('disabled-reason');
    expect(root.querySelector('button')?.getAttribute('aria-describedby')).toBe('hint');
  });

  test('focuses a field passed as an element instead of a selector', async () => {
    const { root, button } = await render(`
      <input id="other" aria-label="Other">
      <explained-button disabled-reason="Fill in the other field.">
        <button type="button">Go</button>
      </explained-button>`);
    root.fixElement = document.getElementById('other');
    await button.press();
    expect(document.activeElement?.id).toBe('other');
  });
});

describe('with a reason and an action', () => {
  const markup = `
    <explained-button disabled-reason="Only owners can delete this project." disabled-action="Ask an owner">
      <button type="button">Delete project</button>
    </explained-button>`;

  test('offers the action and moves focus to it when pressed', async () => {
    const { button } = await render(markup);
    expect(await button.action()).toBeNull();
    await button.press();
    expect(await button.action()).toBe('Ask an owner');
    expect(document.activeElement?.textContent).toBe('Ask an owner');
  });

  test('names the dialog with the reason and marks the button expanded', async () => {
    const { root, button } = await render(markup);
    await button.press();
    const dialog = root.querySelector('[role="dialog"]');
    const label = document.getElementById(dialog?.getAttribute('aria-labelledby') ?? '');
    expect(label?.textContent).toBe('Only owners can delete this project.');
    expect(root.querySelector('button')?.getAttribute('aria-expanded')).toBe('true');
  });

  test('fires an event for the action and returns focus to the button', async () => {
    const { root, button } = await render(markup);
    const onAction = vi.fn();
    root.addEventListener(actionEvent, onAction);
    await button.press();
    await button.pressAction();
    expect(onAction).toHaveBeenCalledOnce();
    expect(await button.action()).toBeNull();
    expect(document.activeElement).toBe(root.querySelector('button'));
  });

  test('closes with Escape and returns focus to the button', async () => {
    const { root, button } = await render(markup);
    await button.press();
    await button.dismiss();
    expect(await button.action()).toBeNull();
    expect(document.activeElement).toBe(root.querySelector('button'));
  });

  test('closes when pressed again', async () => {
    const { button } = await render(markup);
    await button.press();
    await button.press();
    expect(await button.action()).toBeNull();
  });

  test('offers a link when the action has an address', async () => {
    const { root, button } = await render(
      markup.replace('disabled-action=', 'disabled-action-href="/access" disabled-action='),
    );
    await button.press();
    expect(root.querySelector('a')?.getAttribute('href')).toBe('/access');
  });
});

describe('inside a form, with no reason given', () => {
  const markup = `
    <form>
      <label for="name">Full name</label><input id="name" required>
      <label for="licence">Licence number</label><input id="licence" required>
      <explained-button><button>Submit</button></explained-button>
    </form>`;

  test('counts the fields left to fill', async () => {
    const { button } = await render(markup);
    expect(await button.isUnavailable()).toBe(true);
    expect(await button.reason()).toBe('2 things left');
  });

  test('names the field when one is left', async () => {
    const { button } = await render(markup);
    type('name', 'Sam Rivera');
    expect(await button.reason()).toMatch(/^Licence number: /);
  });

  test("doesn't submit, and moves focus to the first field left", async () => {
    const { button } = await render(markup);
    const onSubmit = vi.fn((event: Event) => {
      event.preventDefault();
    });
    document.querySelector('form')?.addEventListener('submit', onSubmit);
    await button.press();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('name');
  });

  test("lets the page show its own error through the field's invalid event", async () => {
    const { button } = await render(markup);
    const onInvalid = vi.fn();
    document.getElementById('name')?.addEventListener('invalid', onInvalid);
    await button.press();
    expect(onInvalid).toHaveBeenCalled();
  });

  test('submits once every field is filled', async () => {
    const { button } = await render(markup);
    type('name', 'Sam Rivera');
    type('licence', 'D123-4567');
    expect(await button.isUnavailable()).toBe(false);
    const onSubmit = vi.fn((event: Event) => {
      event.preventDefault();
    });
    document.querySelector('form')?.addEventListener('submit', onSubmit);
    await button.press();
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  test('leaves a plain button alone', async () => {
    const { button } = await render(markup.replace('<button>', '<button type="button">'));
    expect(await button.isUnavailable()).toBe(false);
  });
});

describe('fails loud', () => {
  test('when the reason is empty', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await render(
      `<explained-button disabled-reason=" " disabled-action="Retry"><button>Go</button></explained-button>`,
    );
    expect(error).toHaveBeenCalledWith(expect.stringContaining('empty'), expect.anything());
  });

  test('when there is no way out', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await render(
      `<explained-button disabled-reason="Paused."><button>Go</button></explained-button>`,
    );
    expect(error).toHaveBeenCalledWith(expect.stringContaining('way out'), expect.anything());
  });

  test('when the field to fix is missing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await render(
      `<explained-button disabled-reason="Add a title." disabled-fix="#nope"><button>Go</button></explained-button>`,
    );
    expect(error).toHaveBeenCalledWith(expect.stringContaining('#nope'), expect.anything());
  });
});
