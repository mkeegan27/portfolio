// @vitest-environment happy-dom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { dialogStack, dialogStackDom } from '../src/index';
import { DialogLayer } from '../src/react';

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 10)));

afterEach(async () => {
  dialogStack().closeAll();
  await settle();
  document.body.replaceChildren();
});

function Settings({ onClose }: { onClose?: (value: unknown) => void }) {
  const [settings, setSettings] = useState(false);
  const [members, setMembers] = useState(false);
  return (
    <>
      <button
        onClick={() => {
          setSettings(true);
        }}
      >
        Settings
      </button>
      <DialogLayer
        open={settings}
        owner="platform"
        onClose={(value) => {
          setSettings(false);
          onClose?.(value);
        }}
      >
        <h2>Settings</h2>
        <button
          onClick={() => {
            setMembers(true);
          }}
        >
          Manage members
        </button>
      </DialogLayer>
      <DialogLayer
        open={members}
        owner="people"
        onClose={() => {
          setMembers(false);
        }}
      >
        <h2>Members</h2>
        <button>Change role</button>
      </DialogLayer>
    </>
  );
}

const ui = () => dialogStackDom(dialogStack());

describe('DialogLayer', () => {
  test('renders nothing on the server', () => {
    expect(renderToString(<Settings />)).toBe('<button>Settings</button>');
  });

  test('opens its children as a layer and moves focus in', async () => {
    render(<Settings />);
    fireEvent.click(screen.getByText('Settings'));
    await settle();
    expect(await ui().layers()).toEqual(['Settings']);
    expect(document.activeElement).toBe(screen.getByText('Manage members'));
  });

  test('a layer opened from inside another joins its flow', async () => {
    render(<Settings />);
    fireEvent.click(screen.getByText('Settings'));
    await settle();
    fireEvent.click(screen.getByText('Manage members'));
    await settle();
    expect(await ui().trail()).toEqual(['Settings', 'Members']);
    // Closing Settings takes Members with it, and React hears about both.
    act(() => dialogStack().layers[0]?.close('done'));
    await settle();
    expect(await ui().layers()).toEqual([]);
    expect(screen.queryByText('Change role')).toBeNull();
  });

  test('tells the app when the person closes it', async () => {
    const onClose = vi.fn();
    render(<Settings onClose={onClose} />);
    fireEvent.click(screen.getByText('Settings'));
    await settle();
    await act(() => ui().escape());
    await settle();
    expect(onClose).toHaveBeenCalledWith(undefined);
    expect(await ui().layers()).toEqual([]);
  });

  test('closes when open turns false or it unmounts', async () => {
    const { rerender, unmount } = render(<DialogLayer open>Hi</DialogLayer>);
    await settle();
    expect(await ui().layers()).toHaveLength(1);
    rerender(<DialogLayer open={false}>Hi</DialogLayer>);
    await settle();
    expect(await ui().layers()).toEqual([]);
    rerender(<DialogLayer open>Hi</DialogLayer>);
    await settle();
    unmount();
    await settle();
    expect(await ui().layers()).toEqual([]);
  });
});
