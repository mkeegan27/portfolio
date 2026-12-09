// @vitest-environment happy-dom
import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { unblockButtonDom } from '../src/index';
import { UnblockButton } from '../src/react';

afterEach(() => {
  document.body.replaceChildren();
});

function adapter() {
  const root = document.querySelector<HTMLElement>('unblock-button');
  if (!root) throw new Error('Nothing rendered');
  return unblockButtonDom(root);
}

describe('UnblockButton', () => {
  test('renders a working button on the server', () => {
    const html = renderToString(
      <UnblockButton disabled={{ reason: 'Add a title.', fix: '#title' }}>Publish</UnblockButton>,
    );
    expect(html).toContain('disabled-reason="Add a title."');
    expect(html).toContain('<button type="button">Publish</button>');
  });

  test('explains why the button is unavailable', async () => {
    render(
      <UnblockButton disabled={{ reason: 'Add a title.', fix: '#title' }}>Publish</UnblockButton>,
    );
    await act(() => Promise.resolve());
    expect(await adapter().isUnavailable()).toBe(true);
    expect(await adapter().reason()).toBe('Add a title.');
  });

  test('calls onPress for the action, not onClick', async () => {
    const onClick = vi.fn();
    const onPress = vi.fn();
    render(
      <UnblockButton
        onClick={onClick}
        disabled={{ reason: 'Paused for maintenance.', action: { label: 'Notify me', onPress } }}
      >
        Publish
      </UnblockButton>,
    );
    await act(() => Promise.resolve());
    await adapter().press();
    await adapter().pressAction();
    expect(onClick).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledOnce();
  });

  test('focuses the field in a fix ref when pressed', async () => {
    const field = createRef<HTMLInputElement>();
    render(
      <>
        <input ref={field} aria-label="Title" />
        <UnblockButton disabled={{ reason: 'Add a title.', fix: field }}>Publish</UnblockButton>
      </>,
    );
    await act(() => Promise.resolve());
    await adapter().press();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Title' }));
  });

  test('passes translated counts through to the element', () => {
    const html = renderToString(
      <UnblockButton remaining={{ one: '{count} cosa', other: '{count} cosas' }}>
        Enviar
      </UnblockButton>,
    );
    expect(html).toContain('disabled-remaining-other="{count} cosas"');
  });

  test('runs onClick when available', async () => {
    const onClick = vi.fn();
    render(<UnblockButton onClick={onClick}>Publish</UnblockButton>);
    await act(() => Promise.resolve());
    await adapter().press();
    expect(onClick).toHaveBeenCalledOnce();
  });
});
