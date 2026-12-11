export const tagName = 'dialog-stack';

/**
 * `now` goes on top and takes focus. `polite` goes to the back of the stack and is there when
 * everything in front of it closes, so it never lands in the middle of someone's flow.
 */
export type Urgency = 'now' | 'polite';

export interface OpenOptions {
  /** Who opened it, for debugging and for the demo. Shows as `data-owner` on the layer. */
  owner?: string | undefined;
  urgency?: Urgency | undefined;
  /** The layer's name in the trail. Defaults to its label or first heading. */
  name?: string | undefined;
  /** Where focus goes when it opens. Defaults to `[autofocus]`, then the first control. */
  focus?: HTMLElement | null | undefined;
}

export interface JumpOptions {
  /** Where focus goes in the layer jumped to. Defaults to where it was. */
  focus?: HTMLElement | null | undefined;
}

export interface Layer {
  readonly element: HTMLElement;
  readonly name: string;
  readonly owner: string;
  /** True while a polite layer is waiting at the back. */
  readonly waiting: boolean;
  readonly open: boolean;
  /** Resolves with the value the layer closed with. */
  readonly result: Promise<unknown>;
  /** Closes this layer and the layers its flow opened on top of it. Works while it's covered. */
  close(value?: unknown): void;
}

export interface DialogStackElement extends HTMLElement {
  open(element: HTMLElement, options?: OpenOptions): Layer;
  /** Closes everything above a layer, in one motion. */
  jumpTo(target: Layer | HTMLElement, options?: JumpOptions): void;
  close(target: Layer | HTMLElement, value?: unknown): void;
  closeAll(): void;
  /** Bottom first. */
  readonly layers: readonly Layer[];
}

/** A layer as the stack sees it. Teams get the same object, typed as `Layer`. */
interface Entry extends Layer {
  /** The layer whose flow opened this one, if a person opened it from inside a layer. */
  parent: Entry | null;
  waiting: boolean;
  closed: boolean;
  lastFocus: HTMLElement | null;
  resolve: (value: unknown) => void;
  /** Marks where the element lived, so it goes back there when it closes. */
  home: Comment;
  wasHidden: HTMLElement['hidden'];
  bar: HTMLElement;
}

const focusable =
  ':is(button,[href],input:not([type=hidden]),select,textarea,[tabindex]):not(:disabled,[tabindex="-1"])';

let ids = 0;

/** Names come from the page's own text, so they go into markup escaped. */
function escape(value: string): string {
  return value.replace(/[&<>"]/g, (character) => `&#${String(character.charCodeAt(0))};`);
}

function descends(entry: Entry, ancestor: Entry): boolean {
  for (let parent = entry.parent; parent; parent = parent.parent) {
    if (parent === ancestor) return true;
  }
  return false;
}

function text(element: Element | null | undefined): string {
  return element?.textContent.trim() ?? '';
}

function create(): CustomElementConstructor {
  return class DialogStack extends HTMLElement implements DialogStackElement {
    #host = document.createElement('dialog');
    #deck = document.createElement('div');
    #entries: Entry[] = [];
    #generation = 0;
    #pageFocus: HTMLElement | null = null;
    /** The element a person just clicked or typed in, until the event's task ends. */
    #activation: EventTarget | null = null;
    #downOutside = false;

    connectedCallback() {
      if (this.#host.isConnected) return;
      this.#host.dataset.part = 'host';
      this.#deck.dataset.part = 'deck';
      this.#host.append(this.#deck);
      this.append(this.#host);

      for (const type of ['click', 'keydown']) {
        this.#host.addEventListener(
          type,
          (event) => {
            this.#activation = event.target;
            setTimeout(() => (this.#activation = null));
          },
          { capture: true },
        );
      }
      this.#host.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        const top = this.#top();
        if (top) this.#remove(top);
      });
      // Escape is handled above, with the same motion as every other close.
      this.#host.addEventListener('cancel', (event) => {
        event.preventDefault();
      });
      // Arrives a task later; by then the stack may have reopened.
      this.#host.addEventListener('close', () => {
        if (!this.#host.open && this.#entries.length) void this.#dismiss([...this.#entries]);
      });
      this.#deck.addEventListener('focusin', (event) => {
        const entry = this.#within(event.target);
        if (entry && event.target instanceof HTMLElement) entry.lastFocus = event.target;
      });
      this.#host.addEventListener('pointerdown', (event) => {
        this.#downOutside = event.target === this.#host || event.target === this.#deck;
      });
      this.#host.addEventListener('click', (event) => {
        this.#click(event);
      });
    }

    get layers(): readonly Layer[] {
      return [...this.#entries];
    }

    open(element: HTMLElement, options: OpenOptions = {}): Layer {
      const existing = this.#resolve(element);
      if (existing) return existing;
      const urgency = options.urgency ?? 'now';
      const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      let resolve: (value: unknown) => void = () => undefined;
      const result = new Promise<unknown>((done) => (resolve = done));
      const entry = this.#prepare(element, options, resolve, result);
      // A layer opened by a person inside another layer joins that layer's flow. One opened by a
      // timer, the network or another part of the page stands on its own.
      entry.parent = urgency === 'polite' ? null : (this.#within(this.#activation) ?? null);

      if (!this.#entries.length) {
        this.#pageFocus = opener;
        this.#lockScroll(true);
        this.#host.showModal();
      }
      if (urgency === 'polite' && this.#entries.length) {
        entry.waiting = true;
        this.#entries.unshift(entry);
        this.#deck.prepend(element);
      } else {
        this.#entries.push(entry);
        this.#deck.append(element);
      }
      this.#render();
      if (entry === this.#top()) this.#focusIn(entry, options.focus);
      return entry;
    }

    jumpTo(target: Layer | HTMLElement, options: JumpOptions = {}) {
      const index = this.#entries.indexOf(this.#resolve(target) as Entry);
      if (index < 0) return;
      void this.#dismiss(
        this.#entries.slice(index + 1).filter((entry) => !entry.waiting),
        options.focus,
      );
    }

    close(target: Layer | HTMLElement, value?: unknown) {
      const entry = this.#resolve(target);
      if (entry) this.#remove(entry, value);
    }

    closeAll() {
      void this.#dismiss([...this.#entries]);
    }

    #prepare(
      element: HTMLElement,
      options: OpenOptions,
      resolve: (value: unknown) => void,
      result: Promise<unknown>,
    ): Entry {
      const home = document.createComment(tagName);
      element.before(home);
      const name = options.name ?? this.#label(element);
      const owner = options.owner ?? '';
      const bar = document.createElement('div');
      bar.dataset.part = 'bar';
      bar.innerHTML = `<nav></nav><button type="button" data-part="close" aria-label="${escape(
        `${this.getAttribute('close-label') ?? 'Close'} ${name}`,
      )}">×</button>`;
      element.prepend(bar);

      if (!element.hasAttribute('role')) element.setAttribute('role', 'dialog');
      element.setAttribute('aria-modal', 'true');
      element.dataset.stackLayer = '';
      element.dataset.stackName = name;
      if (owner) element.dataset.owner = owner;
      const wasHidden = element.hidden;
      element.hidden = false;

      const entry: Entry = {
        element,
        name,
        owner,
        result,
        parent: null,
        waiting: false,
        closed: false,
        lastFocus: null,
        resolve,
        home,
        wasHidden,
        bar,
        get open() {
          return !entry.closed;
        },
        close: (value?: unknown) => {
          this.#remove(entry, value);
        },
      };
      return entry;
    }

    /** Its label, else its first heading, which also becomes its label. */
    #label(element: HTMLElement): string {
      const label = element.getAttribute('aria-label');
      if (label) return label;
      const by = element.getAttribute('aria-labelledby');
      if (by)
        return by
          .split(/\s+/)
          .map((id) => text(document.getElementById(id)))
          .join(' ');
      const heading = element.querySelector('h1,h2,h3,h4,h5,h6');
      if (!heading) return '';
      heading.id ||= `dialog-stack-${String(++ids)}`;
      element.setAttribute('aria-labelledby', heading.id);
      return text(heading);
    }

    #top(): Entry | undefined {
      return this.#entries.at(-1);
    }

    #resolve(target: Layer | HTMLElement): Entry | undefined {
      return this.#entries.find((entry) => entry === target || entry.element === target);
    }

    #within(node: EventTarget | null): Entry | undefined {
      return node instanceof Node
        ? this.#entries.find((entry) => entry.element.contains(node))
        : undefined;
    }

    #remove(entry: Entry, value?: unknown) {
      void this.#dismiss(
        this.#entries.filter((other) => other === entry || descends(other, entry)),
        undefined,
        value,
      );
    }

    #focusIn(entry: Entry, target?: HTMLElement | null) {
      const candidates = [
        target && entry.element.contains(target) ? target : null,
        entry.lastFocus?.isConnected ? entry.lastFocus : null,
        entry.element.querySelector<HTMLElement>('[autofocus]'),
        Array.from(entry.element.querySelectorAll<HTMLElement>(focusable)).find(
          (element) => !entry.bar.contains(element),
        ),
        entry.bar.querySelector<HTMLElement>('[data-part="close"]'),
      ];
      // preventScroll: the stack's own box must never scroll, or every layer jumps.
      candidates.find(Boolean)?.focus({ preventScroll: true });
    }

    #render() {
      const count = this.#entries.length;
      this.#entries.forEach((entry, index) => {
        const depth = count - 1 - index;
        const { element } = entry;
        element.style.setProperty('--dialog-stack-depth', String(depth));
        element.dataset.depth = String(depth);
        element.inert = depth !== 0;
        element.toggleAttribute('data-waiting', entry.waiting);
        const nav = entry.bar.querySelector('nav');
        if (!nav) return;
        if (depth === 0) {
          this.#trail(nav, entry);
          return;
        }
        // A receding layer shows only its top edge, so that edge carries its name.
        nav.innerHTML = `<span data-part="name">${escape(entry.name)}</span>`;
      });
    }

    #trail(nav: HTMLElement, current: Entry) {
      nav.setAttribute('aria-label', this.getAttribute('trail-label') ?? 'Open dialogs');
      const path = this.#entries.filter((entry) => !entry.waiting || entry === current);
      const waiting = this.#entries.filter((entry) => entry.waiting && entry !== current);
      const template = this.getAttribute('waiting-label') ?? '{count} waiting: {names}';
      nav.innerHTML =
        (path.length > 1
          ? `<ol>${path
              .map((entry) =>
                entry === current
                  ? `<li><span aria-current="true">${escape(entry.name)}</span></li>`
                  : `<li><button type="button" data-jump="${String(this.#entries.indexOf(entry))}">${escape(entry.name)}</button></li>`,
              )
              .join('')}</ol>`
          : '') +
        (waiting.length
          ? `<p data-part="waiting">${escape(
              template
                .replace('{count}', String(waiting.length))
                .replace('{names}', waiting.map((entry) => entry.name).join(', ')),
            )}</p>`
          : '');
    }

    #click(event: MouseEvent) {
      const target = event.target as HTMLElement;
      const entry = this.#within(target);
      // Inside a layer. It may no longer be the top one if this click just opened another.
      if (entry) {
        if (entry !== this.#top()) return;
        const jump = target.closest<HTMLElement>('[data-jump]');
        if (jump && entry.bar.contains(jump)) {
          const to = this.#entries[Number(jump.dataset.jump)];
          if (to) this.jumpTo(to);
        } else if (target.closest('[data-part="close"]') && entry.bar.contains(target)) {
          this.#remove(entry);
        }
        return;
      }
      if (!this.#downOutside) return;
      this.#downOutside = false;
      // A receding layer's visible edge jumps to it; empty space closes the top layer.
      for (let index = this.#entries.length - 2; index >= 0; index--) {
        const other = this.#entries[index] as Entry;
        const { left, right, top, bottom } = other.element.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        if (x >= left && x <= right && y >= top && y <= bottom) {
          this.jumpTo(other);
          return;
        }
      }
      const top = this.#top();
      if (top) this.#remove(top);
    }

    /** Closes some layers; the rest settle in the same motion. */
    async #dismiss(doomed: Entry[], focus?: HTMLElement | null, value?: unknown) {
      doomed = doomed.filter((entry) => !entry.closed);
      if (!doomed.length) return;
      const generation = ++this.#generation;
      const wasTop = doomed.includes(this.#top() as Entry);
      const order = [...doomed].sort((a, b) => this.#entries.indexOf(b) - this.#entries.indexOf(a));
      order.forEach((entry, index) => {
        entry.closed = true;
        entry.element.inert = true;
        entry.element.style.setProperty('--dialog-stack-leaving', String(index));
        entry.element.dataset.state = 'leaving';
      });
      this.#entries = this.#entries.filter((entry) => !entry.closed);
      const top = this.#top();
      // A polite layer waiting at the back is simply there now.
      if (top && wasTop) top.waiting = false;
      if (!this.#entries.length) this.#host.dataset.state = 'leaving';
      this.#render();
      if (top && (wasTop || focus)) this.#focusIn(top, focus);
      doomed.forEach((entry) => {
        entry.resolve(value);
      });

      await Promise.all(
        order.flatMap((entry) =>
          entry.element.getAnimations().map((animation) => animation.finished.catch(() => null)),
        ),
      );
      order.forEach((entry) => {
        this.#restore(entry);
      });
      if (generation !== this.#generation || this.#entries.length || !this.#host.open) return;
      this.#host.close();
      delete this.#host.dataset.state;
      this.#lockScroll(false);
      const back = [focus, this.#pageFocus].find(
        (element) => element?.isConnected && !this.contains(element),
      );
      back?.focus({ preventScroll: true });
    }

    #restore(entry: Entry) {
      const { element } = entry;
      entry.bar.remove();
      element.inert = false;
      element.hidden = entry.wasHidden;
      for (const name of [
        'aria-modal',
        'data-stack-layer',
        'data-depth',
        'data-state',
        'data-waiting',
      ]) {
        element.removeAttribute(name);
      }
      for (const name of ['depth', 'leaving'])
        element.style.removeProperty(`--dialog-stack-${name}`);
      entry.home.replaceWith(element);
    }

    /** Keeps the page from scrolling underneath, and pads it so nothing shifts sideways. */
    #lockScroll(locked: boolean) {
      const root = document.documentElement;
      root.style.setProperty(
        '--dialog-stack-scrollbar',
        `${String(window.innerWidth - root.clientWidth)}px`,
      );
      root.toggleAttribute('data-dialog-stack', locked);
    }
  };
}

export function defineDialogStack() {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
  customElements.define(tagName, create());
}

/** The page's one stack: the `<dialog-stack>` already on the page, or a new one at the end of body. */
export function dialogStack(): DialogStackElement {
  defineDialogStack();
  const existing = document.querySelector<DialogStackElement>(tagName);
  if (existing) return existing;
  const stack = document.createElement(tagName) as DialogStackElement;
  document.body.append(stack);
  return stack;
}
