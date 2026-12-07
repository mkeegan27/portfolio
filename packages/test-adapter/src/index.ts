/**
 * A test adapter describes a component the way a person meets it: what they can find on
 * screen and what they can do to it. Tests talk to the adapter instead of the markup, so
 * the markup can change without the tests changing.
 *
 * `Root` is whatever a test environment hands over: an `HTMLElement` in Vitest, a `Locator`
 * in Playwright. Each Craft component exports one adapter per environment with the same `Api`.
 */
export type TestAdapter<Root, Api> = (root: Root) => Api;
