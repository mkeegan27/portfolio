// @vitest-environment happy-dom
import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { explainedButtonDom } from '../src/index';
import { ExplainedButton } from '../src/react';

afterEach(() => {
  document.body.replaceChildren();
});

function adapter() {
  const root = document.querySelector<HTMLElement>('explained-button');
  if (!root) throw new Error('Nothing rendered');
  return explainedButtonDom(root);
}

describe('ExplainedButton', () => {
  test('renders a working button on the server', () => {
    const html = renderToString(
      <ExplainedButton disabled={{ reason: 'Add a title.', fix: '#title' }}>
        Publish
      </ExplainedButton>,
    );
    expect(html).toContain('disabled-reason="Add a title."');
    expect(html).toContain('<button type="button">Publish</button>');
  });

  test('explains why the button is unavailable', async () => {
    render(
      <ExplainedButton disabled={{ reason: 'Add a title.', fix: '#title' }}>
        Publish
      </ExplainedButton>,
    );
    await act(() => Promise.resolve());
    expect(await adapter().isUnavailable()).toBe(true);
    expect(await adapter().reason()).toBe('Add a title.');
  });

  test('calls onPress for the action, not onClick', async () => {
    const onClick = vi.fn();
    const onPress = vi.fn();
    render(
      <ExplainedButton
        onClick={onClick}
        disabled={{ reason: 'Paused for maintenance.', action: { label: 'Notify me', onPress } }}
      >
        Publish
      </ExplainedButton>,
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
        <ExplainedButton disabled={{ reason: 'Add a title.', fix: field }}>Publish</ExplainedButton>
      </>,
    );
    await act(() => Promise.resolve());
    await adapter().press();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Title' }));
  });

  test('runs onClick when available', async () => {
    const onClick = vi.fn();
    render(<ExplainedButton onClick={onClick}>Publish</ExplainedButton>);
    await act(() => Promise.resolve());
    await adapter().press();
    expect(onClick).toHaveBeenCalledOnce();
  });
});
