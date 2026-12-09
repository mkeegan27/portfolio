// @vitest-environment happy-dom
import { act, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vitest';
import { SrCaptions } from '../src/react';

afterEach(() => {
  document.body.replaceChildren();
});

test('renders the demo on the server, with captions added in the browser', () => {
  const html = renderToString(
    <SrCaptions speak rate={300} text={{ cutOff: 'interrompu' }}>
      <button type="button">Publish</button>
    </SrCaptions>,
  );
  expect(html).toContain('<sr-captions speak="" rate="300" text-cut-off="interrompu">');
  expect(html).toContain('<button type="button">Publish</button>');
});

test('calls onSay for every caption', async () => {
  const onSay = vi.fn();
  render(
    <SrCaptions onSay={onSay}>
      <button type="button">Publish</button>
    </SrCaptions>,
  );
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  await act(async () => {
    document.querySelector('button')?.focus();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(onSay).toHaveBeenLastCalledWith({ kind: 'focus', text: 'Publish, button' });
});
