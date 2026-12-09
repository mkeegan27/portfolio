import type { CaptionKind } from './element.js';

/**
 * Lets tests check what a demo would announce, through the captions a person sees. Other Craft
 * components can wrap their demos in `<sr-captions>` and assert on these.
 */
export interface SrCaptionsApi {
  /** Every caption still shown, oldest first, without tags. */
  lines(): Promise<string[]>;
  /** The newest caption, or an empty string before anything is said. */
  latest(): Promise<string>;
  /** The newest caption of one kind, or an empty string. */
  latestOf(kind: CaptionKind): Promise<string>;
  /** Turns reading aloud on or off. */
  toggleSpeech(): Promise<void>;
}

const line = '[data-part="line"]';
const text = '[data-part="text"]';
const speak = '[data-part="speak"]';

/** For a DOM in Vitest. `root` is the `<sr-captions>` element. */
export function srCaptionsDom(root: HTMLElement): SrCaptionsApi {
  const texts = (selector: string) =>
    Array.from(root.querySelectorAll(`${selector} > ${text}`), (node) => node.textContent);
  return {
    lines: () => Promise.resolve(texts(line)),
    latest: () => Promise.resolve(texts(line).at(-1) ?? ''),
    latestOf: (kind) => Promise.resolve(texts(`${line}[data-kind="${kind}"]`).at(-1) ?? ''),
    toggleSpeech: () => {
      root.querySelector<HTMLElement>(speak)?.click();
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
  allTextContents(): Promise<string[]>;
  click(): Promise<void>;
}

/** For Playwright. `root` is a locator for the `<sr-captions>` element. */
export function srCaptionsPlaywright(root: LocatorLike): SrCaptionsApi {
  const texts = (selector: string) => root.locator(`${selector} > ${text}`).allTextContents();
  return {
    lines: () => texts(line),
    latest: async () => (await texts(line)).at(-1) ?? '',
    latestOf: async (kind) => (await texts(`${line}[data-kind="${kind}"]`)).at(-1) ?? '',
    toggleSpeech: () => root.locator(speak).click(),
  };
}
