/*
 * Works out roughly what a screen reader would say as focus moves and live regions change, and
 * captions it word by word. Browsers don't let a page read its own accessibility tree, so this
 * follows the accessible name rules and ARIA states itself, for the patterns Craft demos use.
 * Real screen readers word and order things differently, and users change their settings.
 */
import { defaultRate, sayEvent, type CaptionKind, type SrCaptionsElement } from './element.js';

const live =
  '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"],output';
const fromContent =
  /^(button|link|heading|checkbox|radio|switch|tab|menuitem\w*|option|treeitem|cell|\w*header|tooltip)$/;
const checkable = /^(checkbox|radio|switch|menuitemcheckbox|menuitemradio)$/;
const context = /^(dialog|alertdialog|group|radiogroup|tablist|menu|navigation|region|form)$/;
const watched = ['aria-expanded', 'aria-pressed', 'aria-checked'];
const interactive =
  'button,a[href],input,select,textarea,summary,[role="button"],[role="link"],[tabindex]';

const words: Partial<Record<string, string>> = {
  radio: 'radio button',
  textbox: 'text field',
  searchbox: 'search field',
  combobox: 'combo box',
  listbox: 'list box',
  spinbutton: 'stepper',
  alertdialog: 'alert dialog',
  radiogroup: 'radio group',
  img: 'image',
  tablist: 'tab list',
  menuitem: 'menu item',
};

const inputRoles: Partial<Record<string, string>> = {
  checkbox: 'checkbox',
  radio: 'radio',
  range: 'slider',
  number: 'spinbutton',
  search: 'searchbox',
  button: 'button',
  submit: 'button',
  reset: 'button',
  image: 'button',
  hidden: '',
};

const tagRoles: Partial<Record<string, string>> = {
  button: 'button',
  summary: 'button',
  textarea: 'textbox',
  dialog: 'dialog',
  fieldset: 'group',
  nav: 'navigation',
  form: 'form',
  output: 'status',
};

const squash = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

function isHidden(element: Element): boolean {
  if (element instanceof HTMLElement && element.hidden) return true;
  if (element.getAttribute('aria-hidden') === 'true') return true;
  return 'checkVisibility' in element && !element.checkVisibility({ visibilityProperty: true });
}

function byIds(element: Element, attribute: string): Element[] {
  const root = element.getRootNode() as Document | ShadowRoot;
  return (element.getAttribute(attribute) ?? '')
    .split(/\s+/)
    .flatMap((id) => (id ? (root.getElementById(id) ?? []) : []));
}

const isInput = (element: Element): element is HTMLInputElement =>
  element instanceof HTMLInputElement;
const isSelect = (element: Element): element is HTMLSelectElement =>
  element instanceof HTMLSelectElement;

export function role(element: Element): string {
  const explicit = element.getAttribute('role')?.trim().split(/\s+/)[0];
  if (explicit && explicit !== 'none' && explicit !== 'presentation') return explicit;
  const tag = element.localName;
  if (isInput(element)) return inputRoles[element.type] ?? 'textbox';
  if (isSelect(element)) return element.multiple || element.size > 1 ? 'listbox' : 'combobox';
  if (/^h[1-6]$/.test(tag)) return 'heading';
  if (tag === 'a') return element.hasAttribute('href') ? 'link' : '';
  if (element instanceof HTMLImageElement) return element.alt === '' ? '' : 'img';
  return tagRoles[tag] ?? '';
}

/** Text from `::before` and `::after` counts toward a name, as it does in browsers. */
function generated(element: Element, pseudo: string): string {
  const match = /^"((?:[^"\\]|\\.)*)"/.exec(getComputedStyle(element, pseudo).content);
  return match?.[1]?.replace(/\\(.)/g, '$1') ?? '';
}

/** The text a subtree contributes to a name or description. */
function textOf(node: Element, includeHidden = false, skip?: Element): string {
  let text = generated(node, '::before');
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) text += child.textContent ?? '';
    if (!(child instanceof Element) || child === skip) continue;
    if (includeHidden ? child.getAttribute('aria-hidden') === 'true' : isHidden(child)) continue;
    const own =
      child.getAttribute('aria-label') ??
      (child instanceof HTMLImageElement
        ? child.alt
        : isInput(child) && role(child) === 'textbox'
          ? child.value
          : isSelect(child)
            ? (child.selectedOptions[0]?.text ?? '')
            : textOf(child, includeHidden, skip));
    text += getComputedStyle(child).display === 'inline' ? own : ` ${own} `;
  }
  return squash(text + generated(node, '::after'));
}

export function nameOf(element: Element, elementRole = role(element)): string {
  const labelledBy = squash(
    byIds(element, 'aria-labelledby')
      .map((label) => textOf(label, true))
      .join(' '),
  );
  if (labelledBy) return labelledBy;
  const label = squash(element.getAttribute('aria-label'));
  if (label) return label;
  const labels =
    'labels' in element ? (element.labels as NodeListOf<HTMLLabelElement> | null) : null;
  const fromLabels = squash(
    Array.from(labels ?? [])
      .map((labelElement) => textOf(labelElement, false, element))
      .join(' '),
  );
  if (fromLabels) return fromLabels;
  if (isInput(element) && /^(submit|reset|button)$/.test(element.type)) {
    return element.value || ({ submit: 'Submit', reset: 'Reset' }[element.type] ?? '');
  }
  if (element instanceof HTMLImageElement) return element.alt;
  if (element instanceof HTMLFieldSetElement) {
    return squash(element.querySelector(':scope > legend')?.textContent);
  }
  const content = fromContent.test(elementRole) ? textOf(element) : '';
  return content || squash(element.getAttribute('title') ?? element.getAttribute('placeholder'));
}

function checkedState(element: Element, elementRole: string): string {
  const native = isInput(element);
  if ((native && element.indeterminate) || element.getAttribute('aria-checked') === 'mixed') {
    return 'mixed';
  }
  const on = native ? element.checked : element.getAttribute('aria-checked') === 'true';
  if (elementRole === 'switch') return on ? 'on' : 'off';
  return on ? 'checked' : 'not checked';
}

const popups: Partial<Record<string, string>> = { true: 'menu', listbox: 'list' };

function states(element: Element, elementRole: string): string[] {
  const value = (name: string) => element.getAttribute(name);
  const out: string[] = [];
  if (elementRole === 'heading') {
    out.push(`level ${value('aria-level') ?? /^h([1-6])$/.exec(element.localName)?.[1] ?? '2'}`);
  }
  if (checkable.test(elementRole)) out.push(checkedState(element, elementRole));
  const pressed = value('aria-pressed');
  if (pressed) {
    out.push(pressed === 'true' ? 'pressed' : pressed === 'mixed' ? 'mixed' : 'not pressed');
  }
  const expanded = value('aria-expanded');
  if (expanded) out.push(expanded === 'true' ? 'expanded' : 'collapsed');
  const popup = value('aria-haspopup');
  if (popup && popup !== 'false') out.push(`opens a ${popups[popup] ?? popup}`);
  if (element.matches(':disabled') || value('aria-disabled') === 'true') out.push('unavailable');
  if ((isInput(element) && element.required) || value('aria-required') === 'true') {
    out.push('required');
  }
  const invalid = value('aria-invalid');
  if (invalid && invalid !== 'false') out.push('invalid');
  const current = value('aria-current');
  if (current && current !== 'false') out.push(current === 'page' ? 'current page' : 'current');
  return out;
}

function valueOf(element: Element, elementRole: string): string {
  if (isInput(element) && element.type === 'password') {
    return element.value ? `${String(element.value.length)} characters` : '';
  }
  if (isSelect(element)) return element.selectedOptions[0]?.text ?? '';
  if (isInput(element) || element instanceof HTMLTextAreaElement) {
    return /^(textbox|searchbox|spinbutton|slider)$/.test(elementRole) ? element.value : '';
  }
  if (elementRole === 'slider') {
    return element.getAttribute('aria-valuetext') ?? element.getAttribute('aria-valuenow') ?? '';
  }
  return '';
}

function descriptionOf(element: Element, name: string): string {
  const parts = byIds(element, 'aria-describedby').map((node) => textOf(node, true));
  if (element.getAttribute('aria-invalid') === 'true') {
    parts.push(...byIds(element, 'aria-errormessage').map((node) => textOf(node, true)));
  }
  const title = squash(element.getAttribute('title'));
  if (!parts.length && title) parts.push(title);
  return [...new Set(parts)].filter((part) => part && part !== name).join('. ');
}

const join = (parts: string[]) =>
  parts
    .filter(Boolean)
    .map((part) => part.replace(/[.,;:]+$/, ''))
    .join(', ');

/** What a screen reader would roughly say when focus lands on `element`. */
export function describe(element: Element): string {
  const elementRole = role(element);
  const name = nameOf(element, elementRole);
  const roleWord =
    isInput(element) && element.type === 'password'
      ? 'secure text field'
      : (words[elementRole] ?? elementRole);
  const description = descriptionOf(element, name);
  const said = join([
    name,
    roleWord,
    ...states(element, elementRole),
    valueOf(element, elementRole),
  ]);
  return description ? `${said}. ${description}` : said;
}

interface Line {
  words: HTMLElement[];
  element: HTMLElement;
  timer?: ReturnType<typeof setTimeout>;
  safety?: ReturnType<typeof setTimeout>;
  spoken?: boolean;
}

/** Starts captioning `host`. Returns a function that stops it. */
export function attach(host: SrCaptionsElement): () => void {
  const panel = host.querySelector<HTMLElement>(':scope > [data-part="panel"]');
  const lines = panel?.querySelector<HTMLElement>('[data-part="lines"]');
  if (!panel || !lines) return () => undefined;
  const queue: { text: string; kind: CaptionKind }[] = [];
  const pending = new Map<Element, 'polite' | 'assertive'>();
  let current: Line | null = null;
  let contexts: { element: Element; text: string }[] = [];
  let token = 0;
  let lastFocus: Element | null = null;
  let lastFocusAt = 0;

  const ignored = (node: Node | null | undefined): boolean =>
    !node || panel.contains(node) || !host.contains(node);

  function say(text: string, kind: CaptionKind, interrupt: boolean) {
    const caption = { kind, text: squash(text) };
    if (!caption.text) return;
    host.transcript.push(caption);
    host.dispatchEvent(new CustomEvent(sayEvent, { detail: caption }));
    if (interrupt) {
      queue.length = 0;
      stop(true);
    }
    queue.push(caption);
    if (!current) next();
  }

  // Moving focus cuts a screen reader off mid-sentence. The caption shows what never got said.
  function stop(cutOff: boolean) {
    const line = current;
    if (!line) return;
    token++;
    clearTimeout(line.timer);
    clearTimeout(line.safety);
    if (line.spoken) speechSynthesis.cancel();
    for (const word of line.words) delete word.dataset.current;
    if (cutOff && line.words.some((word) => !('spoken' in word.dataset))) {
      line.element.dataset.cut = '';
      const note = document.createElement('span');
      note.dataset.part = 'cut';
      note.textContent = host.text('cutOff');
      line.element.append(' ', note);
    }
    current = null;
  }

  function next() {
    const item = queue.shift();
    if (!item) return;
    lines?.querySelector('[data-part="hint"]')?.remove();
    const element = document.createElement('p');
    element.dataset.part = 'line';
    element.dataset.kind = item.kind;
    if (item.kind === 'polite' || item.kind === 'assertive') {
      const tag = document.createElement('span');
      tag.dataset.part = 'tag';
      tag.textContent = host.text(item.kind === 'polite' ? 'announcement' : 'alert');
      element.append(tag, ' ');
    }
    const text = document.createElement('span');
    text.dataset.part = 'text';
    const spans = item.text.split(' ').map((word, index) => {
      const span = document.createElement('span');
      span.dataset.part = 'word';
      span.textContent = word;
      text.append(index ? ' ' : '', span);
      return span;
    });
    element.append(text);
    lines?.append(element);
    while (lines && lines.children.length > 12) lines.firstElementChild?.remove();

    const mine = ++token;
    const line: Line = { words: spans, element };
    current = line;
    const light = (upTo: number) => {
      spans.forEach((span, index) => {
        if (index <= upTo) span.dataset.spoken = '';
        if (index === upTo) span.dataset.current = '';
        else delete span.dataset.current;
      });
    };
    const finish = () => {
      if (mine !== token) return;
      light(spans.length);
      clearTimeout(line.timer);
      clearTimeout(line.safety);
      current = null;
      next();
    };
    const rate = Number(host.getAttribute('rate')) || defaultRate;
    const perWord = 60000 / rate;
    const pause = (word: string) => (/[.!?]$/.test(word) ? 350 : /[,;:]$/.test(word) ? 180 : 0);
    const total = spans.reduce((sum, span) => sum + perWord + pause(span.textContent), 0);

    // With speech on, highlight the word the voice is on, when the voice reports it.
    let followVoice = false;
    if (host.speaking) {
      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = host.closest('[lang]')?.getAttribute('lang') ?? '';
      utterance.rate = rate / defaultRate;
      utterance.addEventListener('boundary', (event) => {
        if (mine !== token || event.name !== 'word') return;
        followVoice = true;
        let end = 0;
        light(spans.findIndex((span) => (end += span.textContent.length + 1) > event.charIndex));
      });
      utterance.addEventListener('end', finish);
      utterance.addEventListener('error', finish);
      line.spoken = true;
      speechSynthesis.speak(utterance);
      line.safety = setTimeout(finish, total * 2 + 2000);
    }

    let index = 0;
    const tick = () => {
      if (mine !== token || followVoice) return;
      const word = spans[index];
      if (!word) {
        if (!host.speaking) finish();
        return;
      }
      light(index++);
      line.timer = setTimeout(tick, perWord + pause(word.textContent));
    };
    tick();
  }

  function contextsOf(element: Element) {
    const out: { element: Element; text: string }[] = [];
    for (let node = element.parentElement; node && node !== host; node = node.parentElement) {
      const nodeRole = role(node);
      if (!context.test(nodeRole)) continue;
      const name = nameOf(node, nodeRole);
      if (name || nodeRole.endsWith('dialog')) {
        out.unshift({ element: node, text: join([name, words[nodeRole] ?? nodeRole]) });
      }
    }
    return out;
  }

  function focus(element: Element) {
    if (ignored(element)) return;
    const now = contextsOf(element);
    const entered = now.filter((entry) => !contexts.some((old) => old.element === entry.element));
    contexts = now;
    lastFocus = element;
    lastFocusAt = performance.now();
    say([...entered.map((entry) => entry.text), describe(element)].join('. '), 'focus', true);
  }

  function flush() {
    for (const [region, level] of pending) say(textOf(region), level, level === 'assertive');
    pending.clear();
  }

  const levelOf = (region: Element) =>
    region.getAttribute('aria-live') === 'assertive' || role(region) === 'alert'
      ? 'assertive'
      : 'polite';

  function changed(element: Element, attribute: string) {
    // A focus line already covers a change made in the same moment focus arrived.
    if (element === lastFocus && performance.now() - lastFocusAt < 100) return;
    const elementRole = role(element);
    const now = states(element, elementRole);
    const said =
      attribute === 'aria-expanded'
        ? now.find((state) => /expanded|collapsed/.test(state))
        : checkable.test(elementRole)
          ? checkedState(element, elementRole)
          : now.find((state) => /pressed|mixed/.test(state));
    say(said ?? '', 'change', true);
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target instanceof Element ? record.target : record.target.parentElement;
      if (!target || ignored(target)) continue;
      if (record.type === 'attributes') {
        if (record.attributeName === 'hidden') {
          if (!isHidden(target) && target.matches('[role="alert"]')) {
            pending.set(target, 'assertive');
          }
        } else if (target === document.activeElement) {
          changed(target, record.attributeName ?? '');
        }
        continue;
      }
      for (const added of record.addedNodes) {
        if (added instanceof Element && added.matches('[role="alert"]')) {
          pending.set(added, 'assertive');
        }
      }
      const region = target.closest(live);
      if (region && host.contains(region) && !isHidden(region)) {
        pending.set(region, levelOf(region));
      }
    }
    // Pages often clear a region and refill it; read it once, after it settles.
    if (pending.size) setTimeout(flush, 30);
  });
  observer.observe(host, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['hidden', ...watched],
  });

  const onFocus = (event: FocusEvent) => {
    if (event.target instanceof Element) focus(event.target);
  };
  const onBlur = (event: FocusEvent) => {
    if (!(event.relatedTarget instanceof Node) || !host.contains(event.relatedTarget)) {
      contexts = [];
    }
  };
  // Safari doesn't focus a button on click. Capture runs before the demo's own handlers, which
  // might move focus somewhere else.
  const onClick = (event: MouseEvent) => {
    const control = event.target instanceof Element ? event.target.closest(interactive) : null;
    if (control && control !== document.activeElement) focus(control);
  };
  const onChange = (event: Event) => {
    const element = event.target;
    if (!(element instanceof Element) || element !== document.activeElement || ignored(element)) {
      return;
    }
    const elementRole = role(element);
    say(
      checkable.test(elementRole)
        ? checkedState(element, elementRole)
        : valueOf(element, elementRole),
      'change',
      true,
    );
  };

  host.addEventListener('focusin', onFocus);
  host.addEventListener('focusout', onBlur);
  host.addEventListener('click', onClick, true);
  host.addEventListener('change', onChange);
  // The engine loads after a first focus, so catch up on it.
  if (document.activeElement && host.contains(document.activeElement)) {
    focus(document.activeElement);
  }

  return () => {
    observer.disconnect();
    stop(false);
    host.removeEventListener('focusin', onFocus);
    host.removeEventListener('focusout', onBlur);
    host.removeEventListener('click', onClick, true);
    host.removeEventListener('change', onChange);
  };
}
