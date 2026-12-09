export const tagName = 'explained-button';

/** Fired on the element when someone presses an action that has no link. */
export const actionEvent = 'disabled-action';

const attributes = [
  'disabled-reason',
  'disabled-fix',
  'disabled-action',
  'disabled-action-href',
] as const;

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

interface Blocker {
  reason: string;
  target: HTMLElement | null;
  /** Set when the blocker came from the form's own validation rather than an attribute. */
  field?: Field;
}

export interface ExplainedButtonElement extends HTMLElement {
  /** A field to focus instead of looking up `disabled-fix`. The React wrapper sets it from a ref. */
  fixElement: HTMLElement | null;
}

let ids = 0;

function isField(element: Element): element is Field {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
  );
}

function fieldName(field: Field): string {
  const label = field.labels?.[0]?.textContent.trim();
  return label || field.getAttribute('aria-label') || field.name;
}

/** Every field the browser says is invalid, one per radio group. */
function invalidFields(form: HTMLFormElement): Field[] {
  const seen = new Set<string>();
  return Array.from(form.elements).filter((element): element is Field => {
    if (!isField(element) || !element.willValidate || element.validity.valid) return false;
    if (element instanceof HTMLInputElement && element.type === 'radio') {
      if (seen.has(element.name)) return false;
      seen.add(element.name);
    }
    return true;
  });
}

function create(): CustomElementConstructor {
  return class ExplainedButton extends HTMLElement implements ExplainedButtonElement {
    static observedAttributes = attributes;

    #fix: HTMLElement | null = null;

    get fixElement() {
      return this.#fix;
    }

    set fixElement(element: HTMLElement | null) {
      this.#fix = element;
      this.update();
    }

    #button: HTMLButtonElement | null = null;
    #status: HTMLElement | null = null;
    #panel: HTMLElement | null = null;
    #form: HTMLFormElement | null = null;
    #blockers: Blocker[] = [];
    #id = `explained-button-${String(++ids)}`;

    connectedCallback() {
      // A framework may set fixElement before the element is defined, which leaves an own property
      // hiding the setter. Move it through the setter instead.
      if (Object.hasOwn(this, 'fixElement')) {
        const element = (this as { fixElement: HTMLElement | null }).fixElement;
        Reflect.deleteProperty(this, 'fixElement');
        this.fixElement = element;
      }
      const button = this.querySelector<HTMLButtonElement>(':scope > button');
      if (!button) {
        // When the element is defined before the page finishes parsing, it connects before its
        // children exist. Wait for the button, and only complain if the page loads without one.
        this.#waiting ??= new MutationObserver(() => {
          if (this.querySelector(':scope > button')) this.#retry();
        });
        this.#waiting.observe(this, { childList: true });
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', this.#missing, { once: true });
        } else {
          queueMicrotask(this.#missing);
        }
        return;
      }
      this.#stopWaiting();
      this.#button = button;
      this.#status ??= this.#part('span', 'status');
      this.#status.id = `${this.#id}-status`;
      this.append(this.#status);

      button.addEventListener('click', this.#onPress, { capture: true });
      this.addEventListener('keydown', this.#onKeydown);
      this.addEventListener('focusout', this.#onFocusout);
      this.#form = button.form;
      this.#form?.addEventListener('input', this.update);
      this.#form?.addEventListener('change', this.update);
      this.#form?.addEventListener('submit', this.#onSubmit, { capture: true });
      // Reset changes values after the event, so wait a task to read them.
      this.#form?.addEventListener('reset', this.#onReset);
      this.update();
    }

    #waiting: MutationObserver | null = null;

    #retry() {
      this.#stopWaiting();
      if (this.isConnected) this.connectedCallback();
    }

    #stopWaiting() {
      this.#waiting?.disconnect();
      this.#waiting = null;
      document.removeEventListener('DOMContentLoaded', this.#missing);
    }

    #missing = () => {
      if (!this.#button && this.isConnected && !this.querySelector(':scope > button')) {
        console.error(`<${tagName}> needs a <button> as a direct child.`, this);
      }
    };

    disconnectedCallback() {
      this.#stopWaiting();
      this.#button?.removeEventListener('click', this.#onPress, { capture: true });
      this.removeEventListener('keydown', this.#onKeydown);
      this.removeEventListener('focusout', this.#onFocusout);
      this.#form?.removeEventListener('input', this.update);
      this.#form?.removeEventListener('change', this.update);
      this.#form?.removeEventListener('submit', this.#onSubmit, { capture: true });
      this.#form?.removeEventListener('reset', this.#onReset);
      document.removeEventListener('pointerdown', this.#onOutside);
      this.#form = null;
    }

    attributeChangedCallback() {
      this.update();
    }

    /** Reads the reason again. Call it after changing `fixElement`; attributes and form edits update by themselves. */
    update = () => {
      const button = this.#button;
      if (!button) return;
      this.#blockers = this.#findBlockers(button);
      const [first] = this.#blockers;
      if (!first || !this.#hasAction()) this.#close(false);
      const status = this.#status;
      const described = (button.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter((id) => id && id !== status?.id);

      if (first && status) {
        button.setAttribute('aria-disabled', 'true');
        button.setAttribute('aria-describedby', [...described, status.id].join(' '));
        status.textContent =
          this.#blockers.length === 1
            ? first.reason
            : `${String(this.#blockers.length)} things left`;
        status.hidden = false;
        if (this.#hasAction()) button.setAttribute('aria-haspopup', 'dialog');
        else button.removeAttribute('aria-haspopup');
      } else {
        button.removeAttribute('aria-disabled');
        button.removeAttribute('aria-haspopup');
        button.removeAttribute('aria-expanded');
        button.removeAttribute('aria-controls');
        if (described.length) button.setAttribute('aria-describedby', described.join(' '));
        else button.removeAttribute('aria-describedby');
        if (status) {
          status.textContent = '';
          status.hidden = true;
        }
      }
    };

    #findBlockers(button: HTMLButtonElement): Blocker[] {
      const reason = this.getAttribute('disabled-reason');
      if (reason !== null) {
        const target = this.#fixTarget();
        if (!reason.trim()) console.error(`<${tagName}> has an empty disabled-reason.`, this);
        if (!target && !this.#hasAction()) {
          console.error(
            `<${tagName}> is disabled without a way out. Add disabled-fix or disabled-action.`,
            this,
          );
        }
        return [{ reason, target }];
      }
      // With no reason given, a submit button is blocked by whatever the form's own validation says.
      const form = button.form;
      if (!form || button.type !== 'submit' || button.formNoValidate) return [];
      return invalidFields(form).map((field) => ({
        reason: `${fieldName(field)}: ${field.validationMessage}`,
        target: field,
        field,
      }));
    }

    #fixTarget(): HTMLElement | null {
      if (this.fixElement) return this.fixElement;
      const selector = this.getAttribute('disabled-fix');
      if (!selector) return null;
      const root = this.getRootNode() as Document | ShadowRoot;
      const target = root.querySelector<HTMLElement>(selector);
      if (!target) console.error(`<${tagName}> can't find disabled-fix "${selector}".`, this);
      return target;
    }

    #hasAction(): boolean {
      return Boolean(this.getAttribute('disabled-action')?.trim());
    }

    #onPress = (event: Event) => {
      const [first] = this.#blockers;
      if (!first) return;
      // Nothing the button would normally do runs: no handlers, no form submit.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (first.target) {
        this.#close(false);
        first.target.focus();
        // checkValidity fires `invalid`, so the page's own error message shows up. A page that
        // handles it calls preventDefault; otherwise the browser's message is better than none.
        const { field } = first;
        if (field && !field.checkValidity() && !field.form?.noValidate) {
          field.reportValidity();
        }
      } else if (this.#panel && !this.#panel.hidden) {
        this.#close(true);
      } else {
        this.#open(first.reason);
      }
    };

    #onSubmit = (event: SubmitEvent) => {
      // requestSubmit() and Enter in a field skip the click when the button isn't the submitter.
      if (event.submitter === this.#button && this.#blockers.length) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };

    #onReset = () => {
      setTimeout(this.update);
    };

    #onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && this.#panel && !this.#panel.hidden) {
        event.stopPropagation();
        this.#close(true);
      }
    };

    #onFocusout = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && !this.contains(next)) this.#close(false);
    };

    #onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !this.contains(event.target)) this.#close(false);
    };

    #part<K extends keyof HTMLElementTagNameMap>(tag: K, name: string): HTMLElementTagNameMap[K] {
      const element = document.createElement(tag);
      element.dataset.part = name;
      return element;
    }

    #open(reason: string) {
      const button = this.#button;
      if (!button) return;
      const panel = (this.#panel ??= this.#part('div', 'panel'));
      panel.id = `${this.#id}-panel`;
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-labelledby', `${this.#id}-reason`);

      const text = this.#part('p', 'reason');
      text.id = `${this.#id}-reason`;
      text.textContent = reason;
      // Focus lands on the reason when there's no action to move to.
      text.tabIndex = -1;
      const label = this.getAttribute('disabled-action') ?? '';
      const href = this.getAttribute('disabled-action-href');
      let action: HTMLElement;
      if (href) {
        const link = this.#part('a', 'action');
        link.href = href;
        action = link;
      } else {
        const press = this.#part('button', 'action');
        press.type = 'button';
        press.addEventListener('click', () => {
          this.dispatchEvent(new CustomEvent(actionEvent, { bubbles: true }));
          this.#close(true);
        });
        action = press;
      }
      action.textContent = label;
      panel.replaceChildren(text, ...(label ? [action] : []));
      panel.hidden = false;
      this.append(panel);

      button.setAttribute('aria-expanded', 'true');
      button.setAttribute('aria-controls', panel.id);
      // Open toward whichever side has room, so a button near the edge keeps its panel on screen.
      panel.removeAttribute('data-align');
      if (panel.getBoundingClientRect().right > document.documentElement.clientWidth) {
        panel.dataset.align = 'end';
      }
      document.addEventListener('pointerdown', this.#onOutside);
      (label ? action : text).focus();
    }

    #close(returnFocus: boolean) {
      const panel = this.#panel;
      if (!panel || panel.hidden) return;
      panel.hidden = true;
      this.#button?.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', this.#onOutside);
      if (returnFocus) this.#button?.focus();
    }
  };
}

/** Registers `<explained-button>`. Safe to call more than once, and does nothing on the server. */
export function defineExplainedButton(): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
  customElements.define(tagName, create());
}
