export const tagName = 'sr-captions';

/** Fired on the element for every caption, with `{ kind, text }` as its detail. */
export const sayEvent = 'sr-captions-say';

/**
 * Why a line was said. `focus`: focus moved to something. `change`: something focused changed
 * state. `polite` and `assertive`: a live region announced it.
 */
export type CaptionKind = 'focus' | 'change' | 'polite' | 'assertive';

export interface Caption {
  kind: CaptionKind;
  text: string;
}

/** The interface text, in English until a team sets the matching `text-*` attribute. */
export const defaultText = {
  label: 'Screen reader captions',
  approximate: 'approximate',
  speak: 'Read aloud',
  hint: 'Use the demo to see what a screen reader would say.',
  announcement: 'announcement',
  alert: 'alert',
  cutOff: 'cut off',
};

export type CaptionsText = typeof defaultText;

/** Words a minute, when the page doesn't set `rate`. */
export const defaultRate = 200;

export interface SrCaptionsElement extends HTMLElement {
  /** Everything said so far, oldest first. */
  readonly transcript: Caption[];
  /** Whether captions are also read aloud with the browser's voice. */
  speaking: boolean;
  /** The interface text, with the page's `text-*` overrides applied. */
  text(key: keyof CaptionsText): string;
}

const textAttribute = (key: string) =>
  `text-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

function create(): CustomElementConstructor {
  return class SrCaptions extends HTMLElement implements SrCaptionsElement {
    static observedAttributes = Object.keys(defaultText).map(textAttribute);

    readonly transcript: Caption[] = [];
    speaking = false;
    #panel: HTMLElement | null = null;
    #observer: IntersectionObserver | null = null;
    #loading = false;

    text(key: keyof CaptionsText): string {
      return this.getAttribute(textAttribute(key)) ?? defaultText[key];
    }

    connectedCallback() {
      if (this.#panel) return;
      // Captions are for people who can see them. A screen reader user would hear everything
      // twice, so only the read-aloud button is exposed.
      const panel = (this.#panel = document.createElement('div'));
      panel.dataset.part = 'panel';
      panel.innerHTML =
        '<div data-part="head"><span aria-hidden="true"><span data-part="label"></span> <span data-part="note"></span></span></div>' +
        '<div data-part="lines" aria-hidden="true"><p data-part="hint"></p></div>';
      if (this.hasAttribute('speak') && 'speechSynthesis' in window) {
        const speak = document.createElement('button');
        speak.type = 'button';
        speak.dataset.part = 'speak';
        speak.setAttribute('aria-pressed', 'false');
        speak.addEventListener('click', () => {
          this.speaking = !this.speaking;
          speak.setAttribute('aria-pressed', String(this.speaking));
          if (!this.speaking) speechSynthesis.cancel();
        });
        panel.firstElementChild?.append(speak);
      }
      this.append(panel);
      this.#renderText();

      // The engine waits until the demo is close to the screen or someone uses it, so a page
      // with captions loads no faster or slower than one without.
      const load = () => {
        if (this.#loading) return;
        this.#loading = true;
        void import('./engine.js').then(({ attach }) => attach(this));
      };
      this.addEventListener('focusin', load, { once: true });
      this.addEventListener('pointerdown', load, { once: true });
      if (typeof IntersectionObserver === 'undefined') return;
      this.#observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          this.#observer?.disconnect();
          if ('requestIdleCallback' in window) requestIdleCallback(load);
          else setTimeout(load);
        },
        { rootMargin: '200px' },
      );
      this.#observer.observe(this);
    }

    disconnectedCallback() {
      this.#observer?.disconnect();
    }

    attributeChangedCallback() {
      this.#renderText();
    }

    #renderText() {
      const panel = this.#panel;
      if (!panel) return;
      const parts: [string, keyof CaptionsText][] = [
        ['label', 'label'],
        ['note', 'approximate'],
        ['speak', 'speak'],
        ['hint', 'hint'],
      ];
      for (const [part, key] of parts) {
        const element = panel.querySelector(`[data-part="${part}"]`);
        if (element) element.textContent = this.text(key);
      }
    }
  };
}

/** Registers `<sr-captions>`. Safe to call more than once, and does nothing on the server. */
export function defineSrCaptions(): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
  customElements.define(tagName, create());
}
