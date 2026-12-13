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
  /**
   * The layer whose flow this one joins: a layer, or an element inside one. Defaults to the
   * layer a person just clicked or typed in, which is gone after an `await`, so pass it then.
   * `null` stands it on its own.
   */
  parent?: Layer | HTMLElement | null | undefined;
  /**
   * Asked before a person closes the layer: Escape, its ×, a click outside, or jumping back past
   * it. Return false to keep it open, say to ask about unsaved changes. Closing it from code
   * doesn't ask.
   */
  canClose?: (() => boolean) | undefined;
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
  /** Its own role, if it had one; otherwise it gets `dialog` while it's open. */
  role: string | null;
  bar: HTMLElement;
  canClose: (() => boolean) | undefined;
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
    /** Layers still animating out, so reopening one puts it back first. */
    #leaving = new Map<HTMLElement, Entry>();
    #generation = 0;
    #pageFocus: HTMLElement | null = null;
    /** The element a person just clicked or typed in, until the event's task ends. */
    #activation: EventTarget | null = null;
    #downOutside = false;
    /** When the last layer opened, to catch the second click of a double-click. */
    #opened = 0;
    /** Says out loud that a layer is waiting, since it opens out of sight. */
    #status = document.createElement('p');
    /** Our history entry is the current one, so Back lands on the page with the stack. */
    #pushed = false;
    /** We stepped back off our entry ourselves; the popstate it causes isn't a person. */
    #unpushing = false;
    /** The page's address when we added our entry. A router that moved on owns history now. */
    #url = '';

    connectedCallback() {
      if (this.#host.isConnected) return;
      this.#host.dataset.part = 'host';
      this.#deck.dataset.part = 'deck';
      this.#status.dataset.part = 'status';
      this.#status.setAttribute('role', 'status');
      this.#host.append(this.#deck, this.#status);
      this.append(this.#host);

      for (const type of ['click', 'keydown']) {
        this.#host.addEventListener(
          type,
          (event) => {
            // The second click of a double-click lands on whatever just opened under the
            // pointer, or on the backdrop. Either way, it wasn't meant for it.
            if ((event as MouseEvent).detail > 1 && performance.now() - this.#opened < 500) {
              event.preventDefault();
              event.stopPropagation();
              return;
            }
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
        if (top) this.#remove(top, undefined, true);
      });
      // Escape is handled above. Other close requests (Back on Android) close the top layer too.
      this.#host.addEventListener('cancel', (event) => {
        event.preventDefault();
        const top = this.#top();
        if (top) this.#remove(top, undefined, true);
      });
      // Back where it isn't a close request (Safari, desktop): it pops our history entry.
      window.addEventListener('popstate', () => {
        if (this.#unpushing) this.#unpushing = false;
        else if (this.#pushed && location.href === this.#url) {
          this.#pushed = false;
          const top = this.#top();
          if (top) this.#remove(top, undefined, true);
        }
        // Still open (more layers, or a guard said no): another entry for the next Back.
        if (this.#entries.length) this.#push();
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
      const leaving = this.#leaving.get(element);
      if (leaving) this.#restore(leaving);
      const urgency = options.urgency ?? 'now';
      const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      let resolve: (value: unknown) => void = () => undefined;
      const result = new Promise<unknown>((done) => (resolve = done));
      const entry = this.#prepare(element, options, resolve, result);
      // A layer opened by a person inside another layer joins that layer's flow. One opened by a
      // timer, the network or another part of the page stands on its own.
      const { parent = this.#activation } = options;
      entry.parent =
        urgency === 'polite' || !parent
          ? null
          : (this.#resolve(parent as Layer) ?? this.#within(parent as Node) ?? null);
      this.#opened = performance.now();
      this.#push();

      // Also while the last layers are still leaving: the stack never closed, so it stays.
      if (!this.#entries.length) delete this.#host.dataset.state;
      if (!this.#host.open) {
        this.#pageFocus = opener;
        this.#host.setAttribute('aria-label', this.getAttribute('label') ?? 'Dialogs');
        this.#lockScroll(true);
        this.#host.showModal();
      }
      if (urgency === 'polite' && this.#entries.length) {
        entry.waiting = true;
        this.#entries.unshift(entry);
        this.#deck.prepend(element);
        this.#status.textContent = this.#waiting(this.#entries.filter((other) => other.waiting));
      } else {
        this.#entries.push(entry);
        this.#deck.append(element);
      }
      this.#render();
      if (entry === this.#top()) this.#focusIn(entry, options.focus);
      return entry;
    }

    jumpTo(target: Layer | HTMLElement, options: JumpOptions = {}) {
      this.#jump(target, options.focus);
    }

    #jump(target: Layer | HTMLElement, focus?: HTMLElement | null, asked = false) {
      const index = this.#entries.indexOf(this.#resolve(target) as Entry);
      if (index < 0) return;
      const doomed = this.#entries.slice(index + 1).filter((entry) => !entry.waiting);
      if (!asked || this.#mayClose(doomed)) void this.#dismiss(doomed, focus);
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

      const role = element.getAttribute('role');
      if (!role) element.setAttribute('role', 'dialog');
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
        role,
        bar,
        canClose: options.canClose,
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

    /** Closes a layer and its flow. `asked` when a person did it, so its guards get a say. */
    #remove(entry: Entry, value?: unknown, asked = false) {
      const doomed = this.#entries.filter((other) => other === entry || descends(other, entry));
      if (!asked || this.#mayClose(doomed)) void this.#dismiss(doomed, undefined, value);
    }

    #mayClose(doomed: Entry[]): boolean {
      return doomed.every((entry) => entry.canClose?.() !== false);
    }

    #waiting(waiting: Entry[]): string {
      return waiting.length
        ? (this.getAttribute('waiting-label') ?? '{count} waiting: {names}')
            .replace('{count}', String(waiting.length))
            .replace('{names}', waiting.map((entry) => entry.name).join(', '))
        : '';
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
      const waiting = this.#waiting(
        this.#entries.filter((entry) => entry.waiting && entry !== current),
      );
      nav.innerHTML =
        (path.length > 1
          ? `<ol>${path
              .map((entry) =>
                entry === current
                  ? `<li><span aria-current="true">${escape(entry.name)}</span></li>`
                  : `<li><button type="button" data-jump="${String(this.#entries.indexOf(entry))}">${escape(entry.name)}</button></li>`,
              )
              .join('')}</ol>`
          : '') + (waiting ? `<p data-part="waiting">${escape(waiting)}</p>` : '');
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
          if (to) this.#jump(to, null, true);
        } else if (target.closest('[data-part="close"]') && entry.bar.contains(target)) {
          this.#remove(entry, undefined, true);
        }
        return;
      }
      if (!this.#downOutside) return;
      this.#downOutside = false;
      // Covered layers are inert, so a click on one arrives here. Its × closes it, the rest of
      // its edge jumps to it (unless it's only waiting), and empty space closes the top layer.
      const hit = (element: Element | null) => {
        const box = element?.getBoundingClientRect();
        return (
          !!box &&
          event.clientX >= box.left &&
          event.clientX <= box.right &&
          event.clientY >= box.top &&
          event.clientY <= box.bottom
        );
      };
      for (let index = this.#entries.length - 2; index >= 0; index--) {
        const other = this.#entries[index] as Entry;
        if (!hit(other.element)) continue;
        if (hit(other.bar.querySelector('[data-part="close"]')))
          this.#remove(other, undefined, true);
        else if (!other.waiting) this.#jump(other, null, true);
        return;
      }
      const top = this.#top();
      if (top) this.#remove(top, undefined, true);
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
        this.#leaving.set(entry.element, entry);
      });
      this.#entries = this.#entries.filter((entry) => !entry.closed);
      // Closed some other way: take our history entry back, so Back means the page again.
      if (!this.#entries.length && this.#pushed) {
        this.#pushed = false;
        // Only our own entry. If the app navigated meanwhile, stepping back would undo that.
        if (location.href === this.#url) {
          this.#unpushing = true;
          history.back();
        }
      }
      const top = this.#top();
      // A polite layer waiting at the back is simply there now.
      if (top && wasTop) top.waiting = false;
      this.#status.textContent = '';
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
        if (this.#leaving.get(entry.element) === entry) this.#restore(entry);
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
      this.#leaving.delete(element);
      entry.bar.remove();
      element.inert = false;
      element.hidden = entry.wasHidden;
      for (const name of [
        'aria-modal',
        'data-stack-layer',
        'data-stack-name',
        'data-owner',
        'data-depth',
        'data-state',
        'data-waiting',
        ...(entry.role ? [] : ['role']),
      ]) {
        element.removeAttribute(name);
      }
      for (const name of ['depth', 'leaving'])
        element.style.removeProperty(`--dialog-stack-${name}`);
      // An element with no place on the page (made in script, or its place was removed) just goes.
      if (entry.home.isConnected) entry.home.replaceWith(element);
      else element.remove();
    }

    /** Same URL and state, so the page and its router see nothing new. */
    #push() {
      if (this.#pushed || this.#unpushing) return;
      // Some sandboxed frames refuse; the stack works without Back there.
      try {
        history.pushState(history.state, '');
        this.#pushed = true;
        this.#url = location.href;
      } catch {
        // Back still works through close requests where the browser sends them.
      }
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
