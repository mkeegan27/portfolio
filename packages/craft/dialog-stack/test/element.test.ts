// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  dialogStack,
  dialogStackDom,
  type DialogStackApi,
  type DialogStackElement,
  type Layer,
} from '../src/index';

/*
 * A page built by several teams. The platform team owns Settings, the people team owns Members
 * and the role picker, and the permissions team owns the last-admin warning. On another part of
 * the page, checkout owns the address form, growth asks for a survey and identity warns that the
 * session is ending. None of them know about each other; only the stack does.
 */
const page = `
  <button id="open-settings">Settings</button>
  <button id="edit-address">Edit address</button>
  <section id="settings" hidden><h2>Settings</h2><button id="open-members">Manage members</button></section>
  <section id="members" hidden><h2>Members</h2>
    <button id="role-ada">Change role for Ada</button>
    <button id="role-sam">Change role for Sam</button>
  </section>
  <section id="role" hidden><h2>Ada's role</h2><button id="save-role">Save</button></section>
  <section id="confirm" role="alertdialog" hidden><h2>Last admin</h2><button id="keep" autofocus>Keep Ada</button></section>
  <section id="address" hidden><h2>Shipping address</h2><label>Street <input id="street" value="14 Harbour Rd"></label></section>
  <section id="survey" hidden><h2>Survey</h2><button>Easy</button></section>
  <section id="session" role="alertdialog" hidden><h2>Session</h2><button id="stay">Stay signed in</button></section>`;

const $ = (id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`No #${id}`);
  return element;
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

let stack: DialogStackElement;
let ui: DialogStackApi;
const layers: Record<string, Layer> = {};

/** Wires each opener the way its team would, then presses it like a person. */
async function press(id: string) {
  $(id).focus();
  $(id).click();
  await settle();
}

beforeEach(() => {
  document.body.innerHTML = page;
  stack = dialogStack();
  ui = dialogStackDom(stack);
  const opens: Record<string, [string, string]> = {
    'open-settings': ['settings', 'platform'],
    'open-members': ['members', 'people'],
    'role-ada': ['role', 'people'],
    'role-sam': ['role', 'people'],
    'save-role': ['confirm', 'permissions'],
    'edit-address': ['address', 'checkout'],
  };
  for (const [button, [layer, owner]] of Object.entries(opens)) {
    $(button).addEventListener('click', () => {
      layers[layer] = stack.open($(layer), { owner });
    });
  }
});

afterEach(async () => {
  stack.closeAll();
  await settle();
  stack.remove();
});

const survey = () =>
  (layers.survey = stack.open($('survey'), { owner: 'growth', urgency: 'polite' }));
const session = () => (layers.session = stack.open($('session'), { owner: 'identity' }));

describe('opening', () => {
  test('makes a labelled modal dialog, named by its heading, and moves focus in', async () => {
    await press('open-settings');
    const settings = $('settings');
    expect(await ui.layers()).toEqual(['Settings']);
    expect(settings.getAttribute('role')).toBe('dialog');
    expect(settings.getAttribute('aria-modal')).toBe('true');
    expect(
      document.getElementById(settings.getAttribute('aria-labelledby') ?? '')?.textContent,
    ).toBe('Settings');
    expect(document.activeElement).toBe($('open-members'));
    expect(settings.dataset.owner).toBe('platform');
  });

  test("keeps a team's own role and focuses [autofocus]", async () => {
    await press('open-settings');
    await press('open-members');
    await press('role-ada');
    await press('save-role');
    expect($('confirm').getAttribute('role')).toBe('alertdialog');
    expect(document.activeElement).toBe($('keep'));
  });

  test('opening the same layer twice is ignored', async () => {
    await press('edit-address');
    const first = layers.address;
    await press('edit-address');
    expect(layers.address).toBe(first);
    expect(await ui.layers()).toEqual(['Shipping address']);
  });

  test('locks page scroll while anything is open', async () => {
    await press('open-settings');
    expect(document.documentElement.hasAttribute('data-dialog-stack')).toBe(true);
  });

  test('labels its close button with the layer, in the page language', async () => {
    stack.setAttribute('close-label', 'Fermer');
    await press('open-settings');
    expect($('settings').querySelector('[data-part="close"]')?.getAttribute('aria-label')).toBe(
      'Fermer Settings',
    );
  });
});

describe('closing', () => {
  test('Escape closes only the top layer and returns focus to its opener', async () => {
    await press('open-settings');
    await press('open-members');
    await ui.escape();
    await settle();
    expect(await ui.layers()).toEqual(['Settings']);
    expect(document.activeElement).toBe($('open-members'));
  });

  test('the close button closes the top layer', async () => {
    await press('open-settings');
    await press('open-members');
    await ui.close();
    await settle();
    expect(await ui.layers()).toEqual(['Settings']);
  });

  test('a layer answers with a value', async () => {
    await press('edit-address');
    layers.address?.close('saved');
    expect(await layers.address?.result).toBe('saved');
    expect(layers.address?.open).toBe(false);
  });

  test('closing the last layer puts everything back and returns focus to the page', async () => {
    await press('open-settings');
    await ui.escape();
    await settle();
    expect(await ui.layers()).toEqual([]);
    expect(document.activeElement).toBe($('open-settings'));
    expect(document.documentElement.hasAttribute('data-dialog-stack')).toBe(false);
    const settings = $('settings');
    expect(settings.hidden).toBe(true);
    expect(settings.parentElement).toBe(document.body);
    expect(settings.querySelector('[data-part="bar"]')).toBeNull();
    expect(settings.hasAttribute('aria-modal')).toBe(false);
  });
});

describe('the trail', () => {
  test('names the layers beneath the top one', async () => {
    await press('open-settings');
    expect(await ui.trail()).toEqual([]);
    await press('open-members');
    await press('role-ada');
    expect(await ui.trail()).toEqual(['Settings', 'Members', "Ada's role"]);
  });

  test('jumps back several layers in one go, to where focus was', async () => {
    await press('open-settings');
    await press('open-members');
    await press('role-ada');
    await ui.jumpTo('Settings');
    await settle();
    expect(await ui.layers()).toEqual(['Settings']);
    expect(document.activeElement).toBe($('open-members'));
  });

  test('lets the flow choose where focus lands', async () => {
    await press('open-settings');
    await press('open-members');
    await press('role-ada');
    await press('save-role');
    stack.jumpTo(layers.members as Layer, { focus: $('role-sam') });
    await settle();
    expect(await ui.layers()).toEqual(['Settings', 'Members']);
    expect(document.activeElement).toBe($('role-sam'));
  });

  test('only the top layer can be reached', async () => {
    await press('open-settings');
    await press('open-members');
    expect($('settings').inert).toBe(true);
    expect($('members').inert).toBe(false);
  });
});

describe('teams that know nothing about each other', () => {
  test('an urgent layer goes on top, then hands focus back to the field, caret and all', async () => {
    await press('edit-address');
    const street = $('street') as HTMLInputElement;
    street.focus();
    street.setSelectionRange(5, 5);
    session();
    expect(await ui.layers()).toEqual(['Shipping address', 'Session']);
    expect(document.activeElement).toBe($('stay'));
    layers.session?.close('stay');
    await settle();
    expect(document.activeElement).toBe(street);
    expect(street.selectionStart).toBe(5);
  });

  test('a polite layer waits at the back without moving focus', async () => {
    await press('open-settings');
    await press('open-members');
    const before = document.activeElement;
    survey();
    expect(await ui.layers()).toEqual(['Survey', 'Settings', 'Members']);
    expect(await ui.waiting()).toEqual(['Survey']);
    expect(document.activeElement).toBe(before);
    expect($('members').querySelector('[data-part="waiting"]')?.textContent).toBe(
      '1 waiting: Survey',
    );
  });

  test('a waiting layer is simply there, with focus, once the flow in front closes', async () => {
    await press('open-settings');
    await press('open-members');
    survey();
    await ui.escape();
    await ui.escape();
    expect(await ui.layers()).toEqual(['Survey']);
    expect(await ui.waiting()).toEqual([]);
    expect($('survey').contains(document.activeElement)).toBe(true);
  });

  test('a polite layer on an empty stack opens straight away', async () => {
    survey();
    expect(await ui.layers()).toEqual(['Survey']);
    expect(await ui.waiting()).toEqual([]);
  });

  test("closing a layer closes its flow, not other teams' layers", async () => {
    await press('open-settings');
    await press('open-members');
    await press('role-ada');
    session();
    layers.members?.close();
    await settle();
    expect(await ui.layers()).toEqual(['Settings', 'Session']);
    expect(document.activeElement).toBe($('stay'));
  });

  test('a jump keeps polite layers waiting', async () => {
    await press('open-settings');
    await press('open-members');
    survey();
    await ui.jumpTo('Settings');
    await settle();
    expect(await ui.layers()).toEqual(['Survey', 'Settings']);
  });
});

describe('what people do by accident', () => {
  test("a double-click's second click doesn't close what the first one opened", async () => {
    await press('open-settings');
    const host = stack.querySelector('dialog');
    host?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    host?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    await settle();
    expect(await ui.layers()).toEqual(['Settings']);
  });

  test("a double-click's second click doesn't reach the layer that opened under it", async () => {
    await press('open-settings');
    await press('open-members');
    let clicked = false;
    $('role-ada').addEventListener('click', () => (clicked = true));
    $('role-ada').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    expect(clicked).toBe(false);
    expect(await ui.layers()).toEqual(['Settings', 'Members']);
  });

  test('a layer can keep a person from closing it, say over unsaved changes', async () => {
    let dirty = true;
    stack.open($('address'), { owner: 'checkout', canClose: () => !dirty });
    await ui.escape();
    await ui.close();
    await settle();
    expect(await ui.layers()).toEqual(['Shipping address']);
    dirty = false;
    await ui.escape();
    await settle();
    expect(await ui.layers()).toEqual([]);
  });

  test('jumping back past a guarded layer asks it too; code can still close it', async () => {
    await press('open-settings');
    const role = stack.open($('role'), {
      owner: 'people',
      parent: layers.settings ?? null,
      canClose: () => false,
    });
    await ui.jumpTo('Settings');
    await settle();
    expect(await ui.layers()).toEqual(['Settings', "Ada's role"]);
    role.close();
    await settle();
    expect(await ui.layers()).toEqual(['Settings']);
  });
});

describe('flows across an await', () => {
  test('a layer opened after an await joins the flow it names', async () => {
    await press('open-settings');
    await settle();
    const members = stack.open($('members'), { owner: 'people', parent: $('open-members') });
    expect(await ui.trail()).toEqual(['Settings', 'Members']);
    layers.settings?.close();
    await settle();
    expect(members.open).toBe(false);
  });

  test('without one, it stands on its own', async () => {
    await press('open-settings');
    await settle();
    stack.open($('members'), { owner: 'people' });
    layers.settings?.close();
    await settle();
    expect(await ui.layers()).toEqual(['Members']);
  });
});

describe('screen readers', () => {
  test('the stack has a name, and a waiting layer is announced', async () => {
    await press('open-settings');
    const host = stack.querySelector('dialog');
    expect(host?.getAttribute('aria-label')).toBe('Dialogs');
    survey();
    const status = stack.querySelector('[role="status"]');
    expect(status?.textContent).toBe('1 waiting: Survey');
    await ui.escape();
    await settle();
    expect(status?.textContent).toBe('');
  });
});

describe('reopening', () => {
  test('a layer reopened while it is still leaving stays open', async () => {
    await press('open-settings');
    await press('open-members');
    // Members takes a while to animate out.
    let finish: () => void = () => undefined;
    const finished = new Promise<void>((done) => {
      finish = done;
    });
    $('members').getAnimations = () => [{ finished } as unknown as Animation];
    await ui.escape();
    await press('open-members');
    finish();
    await settle();
    expect(await ui.layers()).toEqual(['Settings', 'Members']);
    expect($('members').hidden).toBe(false);
    expect($('members').querySelectorAll('[data-part="bar"]')).toHaveLength(1);
  });
});

describe('Back', () => {
  test('a close request, like Back on Android, closes only the top layer', async () => {
    await press('open-settings');
    await press('open-members');
    const cancel = new Event('cancel', { cancelable: true });
    stack.querySelector('dialog')?.dispatchEvent(cancel);
    await settle();
    expect(cancel.defaultPrevented).toBe(true);
    expect(await ui.layers()).toEqual(['Settings']);
  });
});

describe('putting things back', () => {
  test('a layer with no place on the page leaves the stack when it closes', async () => {
    await press('open-settings');
    const loose = document.createElement('section');
    loose.innerHTML = '<h2>Loose</h2><button>Ok</button>';
    const layer = stack.open(loose);
    layer.close();
    await settle();
    expect(loose.isConnected).toBe(false);
  });

  test('takes off what it added, and keeps what was there', async () => {
    await press('open-settings');
    await press('open-members');
    layers.members?.close();
    layers.settings?.close();
    await settle();
    for (const id of ['settings', 'members']) {
      expect($(id).hasAttribute('role')).toBe(false);
      expect($(id).hasAttribute('data-owner')).toBe(false);
      expect($(id).hasAttribute('data-stack-name')).toBe(false);
    }
    stack.open($('confirm'));
    stack.close($('confirm'));
    await settle();
    expect($('confirm').getAttribute('role')).toBe('alertdialog');
  });

  test("opens even where the page can't add history", async () => {
    const pushState = vi.spyOn(history, 'pushState').mockImplementation(() => {
      throw new DOMException('Sandboxed', 'SecurityError');
    });
    await press('open-settings');
    expect(await ui.layers()).toEqual(['Settings']);
    pushState.mockRestore();
  });
});
