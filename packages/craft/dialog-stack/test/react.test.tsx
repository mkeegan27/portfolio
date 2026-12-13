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

  test('a layer nested in another closes with it, even when it opened after an await', async () => {
    function Account() {
      const [account, setAccount] = useState(false);
      const [plans, setPlans] = useState(false);
      return (
        <>
          <button
            onClick={() => {
              setAccount(true);
            }}
          >
            Account
          </button>
          <DialogLayer
            open={account}
            onClose={() => {
              setAccount(false);
            }}
          >
            <h2>Account</h2>
            <button
              onClick={() => {
                void Promise.resolve()
                  .then(() => new Promise((done) => setTimeout(done, 5)))
                  .then(() => {
                    setPlans(true);
                  });
              }}
            >
              Change plan
            </button>
            <DialogLayer
              open={plans}
              onClose={() => {
                setPlans(false);
              }}
            >
              <h2>Plans</h2>
            </DialogLayer>
          </DialogLayer>
        </>
      );
    }
    render(<Account />);
    fireEvent.click(screen.getByText('Account'));
    await settle();
    fireEvent.click(screen.getByText('Change plan'));
    await settle();
    await settle();
    expect(await ui().trail()).toEqual(['Account', 'Plans']);
    // Closing Account unmounts Plans, which closes it.
    act(() => dialogStack().layers[0]?.close());
    await settle();
    expect(await ui().layers()).toEqual([]);
  });

  test('can keep a person from closing it', async () => {
    function Guarded() {
      const [dirty, setDirty] = useState(true);
      return (
        <DialogLayer open canClose={() => !dirty}>
          <h2>Address</h2>
          <button
            onClick={() => {
              setDirty(false);
            }}
          >
            Save
          </button>
        </DialogLayer>
      );
    }
    render(<Guarded />);
    await settle();
    await act(() => ui().escape());
    await settle();
    expect(await ui().layers()).toEqual(['Address']);
    fireEvent.click(screen.getByText('Save'));
    await act(() => ui().escape());
    await settle();
    expect(await ui().layers()).toEqual([]);
  });
});
