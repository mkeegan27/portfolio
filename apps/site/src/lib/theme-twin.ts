// A second copy of the page, for the dark side of a light and dark split. It lives in a frame of its
// own, so its ids, radio groups and custom elements can't get mixed up with the real page's. It's
// hidden from everything but the eye: the pointer, focus and assistive technology all go to the
// real page underneath, and the copy borrows how that looks.

export interface ThemeTwin {
  /** Settles once the copy's frame and fonts have loaded, so its first showing isn't blank. */
  ready: Promise<void>;
  /** Copies the page if the copy isn't up to date. */
  prepare: () => void;
  /** Repeats a style change on the copy. */
  set: (element: HTMLElement, property: string, value: string) => void;
  /** Shows the copy up to `share` of the page's width, in its own colors. */
  show: (share: number, colors: [string, string][], scheme: 'light' | 'dark') => void;
  hide: () => void;
  /** Stops watching the page for changes while the blend makes its own. */
  pause: () => void;
  resume: () => void;
}

// Open dialogs are drawn above the frame already, so a copy would only show up twice.
const notCopied = 'script, dialog, .theme-twin, .skip-link';

export function createThemeTwin(root: HTMLElement): ThemeTwin {
  const darkOs = matchMedia('(prefers-color-scheme: dark)');
  const frame = document.createElement('iframe');
  frame.className = 'theme-twin';
  frame.tabIndex = -1;
  frame.ariaHidden = 'true';
  frame.hidden = true;
  frame.srcdoc = '<!doctype html><title>Theme preview</title>';

  let ready: Document | undefined;
  let copies = new WeakMap<Element, HTMLElement>();
  let stale = true;
  let colors: [string, string][] = [];
  let scheme = 'light';

  const loaded = new Promise<void>((resolve) => {
    frame.addEventListener(
      'load',
      () => {
        ready = frame.contentDocument ?? undefined;
        if (!ready) {
          resolve();
          return;
        }
        for (const style of document.querySelectorAll('head style')) {
          ready.head.append(ready.importNode(style, true));
        }
        // A frame loads its own fonts, even ones the page already has. One that can't load falls
        // back, as it does on the page.
        const fonts = Array.from(ready.fonts, (font) => font.load());
        void Promise.allSettled(fonts).then(() => {
          resolve();
        });
      },
      { once: true },
    );
  });
  document.body.append(frame);

  function copy() {
    if (!ready) return;
    const target = ready;
    const view = target.defaultView;
    copies = new WeakMap([[root, target.documentElement]]);
    const body = target.importNode(document.body, true);

    // The same tree twice, so walking both in step pairs every element with its copy.
    const originals = document.body.querySelectorAll<HTMLElement>('*');
    const copied = Array.from(body.querySelectorAll<HTMLElement>('*'));
    for (const [index, original] of originals.entries()) {
      const element = copied[index];
      if (!element) break;
      copies.set(original, element);
      if (original.hasAttribute('style')) element.style.cssText = original.style.cssText;
      // Components style themselves by whether they're defined, but shouldn't run twice.
      const name = original.localName;
      if (view && customElements.get(name) && !view.customElements.get(name)) {
        const Base = (view as unknown as typeof globalThis).HTMLElement;
        view.customElements.define(name, class extends Base {});
      }
    }
    for (const element of body.querySelectorAll(notCopied)) element.remove();
    // The page has these images already, so the copy can draw them in its first frame.
    for (const image of body.querySelectorAll('img')) image.decoding = 'sync';
    body.inert = true;
    target.body.replaceWith(body);
    stale = false;
    paint();
  }

  function paint() {
    if (!ready) return;
    // To a page in a frame, the frame's own scheme is the OS setting. Left to inherit the current
    // theme's, Default's swatch would show its light colors on a dark OS.
    frame.style.colorScheme = darkOs.matches ? 'dark' : 'light';
    const html = ready.documentElement;
    html.lang = root.lang;
    html.dataset.themeBlend = '';
    if (root.dataset.theme) html.dataset.theme = root.dataset.theme;
    else delete html.dataset.theme;
    html.style.cssText = root.style.cssText;
    html.style.overflow = 'hidden';
    html.style.colorScheme = scheme;
    for (const [name, color] of colors) html.style.setProperty(name, color);
    // The slider's text changes with every step, which isn't worth a whole new copy.
    const readout = document.querySelector('.theme-readout');
    const copied = readout && copies.get(readout);
    if (copied) copied.textContent = readout.textContent;
    fit();
  }

  // As tall as the page, so the two scroll as one.
  function fit() {
    const height = Math.max(document.body.getBoundingClientRect().height, root.clientHeight);
    frame.style.height = `${String(height)}px`;
  }

  let queued = 0;
  const changes = new MutationObserver(() => {
    stale = true;
    queued ||= requestAnimationFrame(() => {
      queued = 0;
      if (!frame.hidden) copy();
    });
  });
  const sizes = new ResizeObserver(fit);
  let watching = false;
  function watch(on: boolean) {
    if (watching === on) return;
    watching = on;
    if (on) {
      const everything = { subtree: true, childList: true, characterData: true, attributes: true };
      changes.observe(document.body, everything);
      sizes.observe(document.body);
    } else {
      changes.disconnect();
      sizes.disconnect();
    }
  }

  function mirror(
    event: string,
    attribute: string,
    on: boolean,
    when = ':any-link, :focus-visible',
  ) {
    document.addEventListener(event, ({ target }) => {
      if (frame.hidden || !(target instanceof Element)) return;
      const element = target.closest(when);
      if (element) copies.get(element)?.toggleAttribute(attribute, on);
    });
  }
  mirror('pointerover', 'data-twin-hover', true, 'a');
  mirror('pointerout', 'data-twin-hover', false, 'a');
  mirror('focusin', 'data-twin-focus', true, ':focus-visible');
  mirror('focusout', 'data-twin-focus', false, '*');
  // Typing changes no markup, so nothing else would notice it.
  document.addEventListener('input', () => {
    if (!frame.hidden) copy();
  });

  return {
    ready: loaded,
    prepare() {
      if (stale) copy();
    },
    set(element, property, value) {
      if (!stale) copies.get(element)?.style.setProperty(property, value);
    },
    show(share, nextColors, nextScheme) {
      colors = nextColors;
      scheme = nextScheme;
      frame.hidden = false;
      frame.style.clipPath = `inset(0 ${String((1 - share) * 100)}% 0 0)`;
      paint();
    },
    hide() {
      frame.hidden = true;
      stale = true;
      watch(false);
    },
    pause() {
      watch(false);
    },
    resume() {
      if (frame.hidden) return;
      fit();
      watch(true);
    },
  };
}
