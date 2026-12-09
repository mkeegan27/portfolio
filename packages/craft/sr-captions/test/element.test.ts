// @vitest-environment happy-dom
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import {
  defineSrCaptions,
  sayEvent,
  srCaptionsDom,
  type Caption,
  type SrCaptionsElement,
} from '../src/index';

beforeAll(defineSrCaptions);

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const settle = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

async function render(html: string) {
  document.body.innerHTML = html;
  await settle();
  const root = document.querySelector<SrCaptionsElement>('sr-captions');
  if (!root) throw new Error('No <sr-captions> in the markup');
  // The engine loads on first focus; start it the way a person would, then let it arrive.
  root.dispatchEvent(new FocusEvent('focusin'));
  await settle(20);
  return { root, captions: srCaptionsDom(root) };
}

const form = `
  <sr-captions speak>
    <form>
      <label for="title">Post title</label>
      <input id="title">
      <button type="button" aria-disabled="true" aria-describedby="why">Publish</button>
      <span id="why">Add a title to publish.</span>
      <p role="status" id="status"></p>
      <div id="alerts"></div>
    </form>
  </sr-captions>`;

test('hides the captions from screen readers, so nothing is heard twice', async () => {
  const { root } = await render(form);
  expect(root.querySelector('[data-part="lines"]')?.getAttribute('aria-hidden')).toBe('true');
  expect(root.querySelector('[data-part="head"] > span')?.getAttribute('aria-hidden')).toBe('true');
});

test('captions what focus lands on', async () => {
  const { captions } = await render(form);
  document.querySelector<HTMLElement>('button')?.focus();
  expect(await captions.latest()).toBe('Publish, button, unavailable. Add a title to publish.');
});

test('names a form when focus first enters it, not again inside it', async () => {
  const { root } = await render(form.replace('<form>', '<form aria-label="New post">'));
  document.querySelector<HTMLElement>('#title')?.focus();
  document.querySelector<HTMLElement>('button')?.focus();
  expect(root.transcript.map((caption) => caption.text)).toEqual([
    'New post, form. Post title, text field',
    'Publish, button, unavailable. Add a title to publish.',
  ]);
});

test('captions a polite announcement after it settles', async () => {
  const { captions } = await render(form);
  const status = document.querySelector('#status');
  if (status) status.textContent = 'Published.';
  await settle(60);
  expect(await captions.latestOf('polite')).toBe('Published.');
});

test('tags announcements, so people can tell them from focus', async () => {
  const { root } = await render(form);
  const status = document.querySelector('#status');
  if (status) status.textContent = 'Published.';
  await settle(60);
  expect(root.querySelector('[data-kind="polite"] > [data-part="tag"]')?.textContent).toBe(
    'announcement',
  );
});

test('captions an alert added to the page as assertive', async () => {
  const { captions } = await render(form);
  document
    .querySelector('#alerts')
    ?.insertAdjacentHTML('beforeend', '<p role="alert">Connection lost.</p>');
  await settle(60);
  expect(await captions.latestOf('assertive')).toBe('Connection lost.');
});

test('marks a caption as cut off when focus moves before it finishes', async () => {
  const { root } = await render(form);
  document.querySelector<HTMLElement>('button')?.focus();
  document.querySelector<HTMLElement>('#title')?.focus();
  const first = root.querySelectorAll('[data-part="line"]')[0];
  expect(first?.hasAttribute('data-cut')).toBe(true);
  expect(first?.querySelector('[data-part="cut"]')?.textContent).toBe('cut off');
});

test('says a checkbox state when it changes', async () => {
  const { captions } = await render(
    `<sr-captions><label><input type="checkbox"> Owner</label></sr-captions>`,
  );
  const box = document.querySelector<HTMLInputElement>('input');
  box?.focus();
  box?.click();
  expect(await captions.latestOf('change')).toBe('checked');
});

test('fires an event and keeps a transcript for every caption', async () => {
  const { root } = await render(form);
  const heard: Caption[] = [];
  root.addEventListener(sayEvent, (event) => heard.push((event as CustomEvent<Caption>).detail));
  document.querySelector<HTMLElement>('#title')?.focus();
  expect(heard).toEqual([{ kind: 'focus', text: 'Post title, text field' }]);
  expect(root.transcript.at(-1)).toEqual(heard[0]);
});

test('lets teams replace the interface text', async () => {
  vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel: vi.fn() });
  const { root } = await render(
    form.replace('<sr-captions speak>', '<sr-captions speak text-label="Ce que dit le lecteur">'),
  );
  expect(root.querySelector('[data-part="label"]')?.textContent).toBe('Ce que dit le lecteur');
  root.setAttribute('text-speak', 'Lire à voix haute');
  expect(root.querySelector('[data-part="speak"]')?.textContent).toBe('Lire à voix haute');
});

test('ignores focus on its own read-aloud button', async () => {
  const { root } = await render(form);
  root.querySelector<HTMLElement>('[data-part="speak"]')?.focus();
  expect(root.transcript).toEqual([]);
});

test('offers reading aloud only when asked to, and turns it on and off', async () => {
  vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel: vi.fn() });
  const { root, captions } = await render(form);
  const speak = root.querySelector('[data-part="speak"]');
  expect(speak?.getAttribute('aria-pressed')).toBe('false');
  await captions.toggleSpeech();
  expect(root.speaking).toBe(true);
  expect(speak?.getAttribute('aria-pressed')).toBe('true');
  await captions.toggleSpeech();
  expect(root.speaking).toBe(false);
  const plain = await render(form.replace('<sr-captions speak>', '<sr-captions>'));
  expect(plain.root.querySelector('[data-part="speak"]')).toBeNull();
});
