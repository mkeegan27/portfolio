/**
 * The same questions for Vitest and Playwright. Tests ask what a person can see and do; they never
 * reach for the markup, so it can change without the tests changing.
 */
export interface ExplainedButtonApi {
  /** Whether assistive technology is told the button is unavailable. */
  isUnavailable(): Promise<boolean>;
  /** What the button says about why, next to it and as its description. Empty when available. */
  reason(): Promise<string>;
  /** Presses the button the way a person would. */
  press(): Promise<void>;
  /** The label of the action offered after a press, or null when nothing is offered. */
  action(): Promise<string | null>;
  pressAction(): Promise<void>;
  /** Closes what a press opened, with Escape. */
  dismiss(): Promise<void>;
}

const button = ':scope > button';
const status = ':scope > [data-part="status"]';
const panel = ':scope > [data-part="panel"]:not([hidden])';
const action = '[data-part="action"]';

function find(root: HTMLElement, selector: string): HTMLElement | null {
  return root.querySelector<HTMLElement>(selector);
}

function get(root: HTMLElement, selector: string): HTMLElement {
  const element = find(root, selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
}

/** For a DOM in Vitest. `root` is the `<explained-button>` element. */
export function explainedButtonDom(root: HTMLElement): ExplainedButtonApi {
  return {
    isUnavailable: () =>
      Promise.resolve(get(root, button).getAttribute('aria-disabled') === 'true'),
    reason: () => Promise.resolve(find(root, status)?.textContent ?? ''),
    press: () => {
      get(root, button).click();
      return Promise.resolve();
    },
    action: () => {
      const open = find(root, panel);
      return Promise.resolve(open ? (find(open, action)?.textContent ?? null) : null);
    },
    pressAction: () => {
      get(get(root, panel), action).click();
      return Promise.resolve();
    },
    dismiss: () => {
      const target = root.contains(document.activeElement) ? document.activeElement : root;
      target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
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
  getAttribute(name: string): Promise<string | null>;
  textContent(): Promise<string | null>;
  count(): Promise<number>;
  click(options?: { force?: boolean }): Promise<void>;
  press(key: string): Promise<void>;
}

/** For Playwright. `root` is a locator for the `<explained-button>` element. */
export function explainedButtonPlaywright(root: LocatorLike): ExplainedButtonApi {
  const openPanel = root.locator(panel);
  return {
    isUnavailable: async () =>
      (await root.locator(button).getAttribute('aria-disabled')) === 'true',
    reason: async () =>
      (await root.locator(status).count())
        ? ((await root.locator(status).textContent()) ?? '')
        : '',
    // Playwright won't click an aria-disabled element, but people can, and that press is the point.
    // `force` skips that check and still clicks with the mouse.
    press: () => root.locator(button).click({ force: true }),
    action: async () =>
      (await openPanel.locator(action).count()) ? openPanel.locator(action).textContent() : null,
    pressAction: () => openPanel.locator(action).click(),
    dismiss: () => root.locator(':focus').press('Escape'),
  };
}
