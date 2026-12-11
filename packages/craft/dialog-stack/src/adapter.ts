/**
 * The same questions for Vitest and Playwright. Tests ask what a person can see and do; they never
 * reach for the markup, so it can change without the tests changing.
 */
export interface DialogStackApi {
  /** The open layers' names, bottom first, including any waiting at the back. */
  layers(): Promise<string[]>;
  /** The names of polite layers waiting at the back. */
  waiting(): Promise<string[]>;
  /** The top layer's trail: the names of the layers beneath it, then its own. */
  trail(): Promise<string[]>;
  /** Presses a layer's name in the trail. */
  jumpTo(name: string): Promise<void>;
  /** Presses the top layer's close button. */
  close(): Promise<void>;
  /** Presses Escape where focus is. */
  escape(): Promise<void>;
}

const layer = '[data-stack-layer]';
const top = '[data-stack-layer][data-depth="0"]';
const waiting = '[data-stack-layer][data-waiting]';
const trail = `${top} [data-part="bar"] li`;

function names(elements: Iterable<Element>): string[] {
  return Array.from(elements, (element) => element.getAttribute('data-stack-name') ?? '');
}

/** For a DOM in Vitest. `root` is the `<dialog-stack>` element. */
export function dialogStackDom(root: HTMLElement): DialogStackApi {
  const press = (selector: string, name?: string) => {
    const match = Array.from(root.querySelectorAll<HTMLElement>(selector)).find(
      (element) => name === undefined || element.textContent === name,
    );
    if (!match) throw new Error(`No ${name ?? selector}`);
    match.click();
    return Promise.resolve();
  };
  return {
    layers: () =>
      Promise.resolve(names(root.querySelectorAll(`${layer}:not([data-state="leaving"])`))),
    waiting: () => Promise.resolve(names(root.querySelectorAll(waiting))),
    trail: () =>
      Promise.resolve(Array.from(root.querySelectorAll(trail), (item) => item.textContent)),
    jumpTo: (name) => press(`${top} [data-jump]`, name),
    close: () => press(`${top} [data-part="close"]`),
    escape: () => {
      (document.activeElement ?? root).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      return Promise.resolve();
    },
  };
}

/**
 * The parts of a Playwright `Locator` the adapter uses, so the package doesn't depend on
 * Playwright.
 */
export interface LocatorLike {
  locator(selector: string): LocatorLike;
  getByRole(role: 'button', options: { name: string; exact: boolean }): LocatorLike;
  getAttribute(name: string): Promise<string | null>;
  allTextContents(): Promise<string[]>;
  count(): Promise<number>;
  nth(index: number): LocatorLike;
  click(): Promise<void>;
  press(key: string): Promise<void>;
}

/** For Playwright. `root` is a locator for the `<dialog-stack>` element. */
export function dialogStackPlaywright(root: LocatorLike): DialogStackApi {
  const namesOf = async (selector: string) => {
    const found = root.locator(selector);
    const result: string[] = [];
    for (let index = 0; index < (await found.count()); index++) {
      result.push((await found.nth(index).getAttribute('data-stack-name')) ?? '');
    }
    return result;
  };
  return {
    layers: () => namesOf(`${layer}:not([data-state="leaving"])`),
    waiting: () => namesOf(waiting),
    trail: () => root.locator(trail).allTextContents(),
    jumpTo: (name) =>
      root.locator(`${top} [data-part="bar"]`).getByRole('button', { name, exact: true }).click(),
    close: () => root.locator(`${top} [data-part="close"]`).click(),
    escape: () => root.locator(':focus').press('Escape'),
  };
}
