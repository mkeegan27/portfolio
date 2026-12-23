import { blendAt, setTheme } from './theme-store';
import { createThemeTwin } from './theme-twin';
import type { Theme } from './themes';

// Shows the page partway between two themes. On a theme, the page is plain CSS and none of this
// touches it. In between:
//
// - Tokens with a number or a color in them are mixed.
// - Typefaces and letter case can't be, so words (letters, in section labels) switch one by one.
// - Alignment is laid out both ways, and everything sits partway between its two places.
// - Section labels travel. The text makes room first, so they never cross it.
// - From light to dark, colors aren't mixed: midway, text and background would be the same gray.
//   The dark theme sweeps across instead, on a second copy of the page (theme-twin.ts).
//
// Every value is read from the themes' own CSS, so a preset never has to be described twice.

export interface ThemeBlend {
  /** Whole numbers are themes, in slider order. */
  show: (position: number) => void;
}

const colorTokens = [
  'background',
  'surface',
  'text',
  'text-muted',
  'border',
  'accent',
  'focus',
].map((name) => `--color-${name}`);
const numberTokens = [
  '--layout-width',
  '--layout-section-space',
  '--leading-body',
  '--leading-heading',
  '--text-lede',
  '--text-display',
  '--weight-display',
  '--tracking-display',
  '--label-size',
  '--label-weight',
  '--label-tracking',
  '--radius-small',
  '--radius-medium',
];
const alignmentTokens = [
  '--layout-flow',
  '--layout-justify',
  '--layout-align',
  '--layout-text-align',
  '--layout-measure-margin',
  '--layout-facts-columns',
  '--layout-facts-key-align',
];
const ruleTokens = ['--layout-rule', '--layout-rule-image'];

// Demos and code keep their own text; only the page around them blends word by word.
const wordScopes = '.site-header nav, main, .site-footer';
const notWords =
  '.demos, [hidden], pre, button, input, svg, script, style, .visually-hidden, [role="status"]';
// Splitting a long page into words makes every frame slower, so past this many pieces only the text
// near the screen is split while the slider moves. The rest follows once it stops.
const longPage = 700;
const settleDelay = 150;
const blocks = '.entry-thumbnail, .demo h3';
const measures = '.lede, .prose, .display';

interface Spot {
  /** Whether the label sits above the text rather than beside it. */
  above: boolean;
  sideways: boolean;
  sticky: boolean;
  /** Above the text, the share of the free space on the label's left; beside it, pixels. */
  x: number;
  /** How wide the label can get before it wraps. */
  room: number;
  /** Space kept clear around the text for the label. */
  left: number;
  right: number;
  top: number;
}

interface Sample {
  tokens: Map<string, string>;
  dark: boolean;
  spots: Spot[];
  widths: number[];
  faces: { family: string; transform: string }[];
}

interface Word {
  element: HTMLElement;
  /** When it switches to the next theme's typeface, from 0 to 1. */
  turn: number;
}

interface Section {
  element: HTMLElement;
  label: HTMLElement;
  body: HTMLElement;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** 0 before `start`, 1 after `end`, and a smooth climb in between. */
function ramp(value: number, start: number, end: number) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}
/** Spread out but the same every time, so dragging back and forth retraces its steps. */
function scatter(index: number) {
  const value = Math.sin(index * 127.1 + 11.7) * 43758.5453;
  return 0.1 + 0.8 * (value - Math.floor(value));
}

function mixNumbers(a: string, b: string, t: number): string {
  const typed = (value: string) => (value === '0' ? '0px' : value === 'normal' ? '0em' : value);
  return a === b ? a : `calc(${typed(a)} * ${String(1 - t)} + ${typed(b)} * ${String(t)})`;
}
const mixColors = (a: string, b: string, t: number) =>
  `color-mix(in oklab, ${a} ${String((1 - t) * 100)}%, ${b})`;

function textRect(element: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}

export async function createThemeBlend(root: HTMLElement): Promise<ThemeBlend> {
  const wide = matchMedia('(width >= 48rem)');
  const darkOs = matchMedia('(prefers-color-scheme: dark)');
  const forcedColors = matchMedia('(forced-colors: active)');

  const twin = createThemeTwin(root);
  const sections: Section[] = [];
  for (const element of document.querySelectorAll<HTMLElement>('main > .section')) {
    const label = element.querySelector<HTMLElement>(':scope > .section-label');
    const body = element.querySelector<HTMLElement>(':scope > .section-body');
    if (label && body) sections.push({ element, label, body });
  }
  const names = new Map(
    sections.map(({ label }) => [
      label,
      Array.from(label.childNodes, (node) => (node instanceof Text ? node.data : ''))
        .join('')
        .trim(),
    ]),
  );
  const measured = Array.from(document.querySelectorAll<HTMLElement>(measures));

  let position = 0;
  let words: Word[] = [];
  let movable: { element: HTMLElement; inline: boolean; x: number; y: number }[] = [];
  let restoreText: (() => void)[] = [];
  let pair: { from: Theme; to: Theme; a: Sample; b: Sample } | undefined;
  let stuck: (() => void) | undefined;
  /** Whether all of the page's text is split, not only what's near the screen. */
  let complete = false;
  /** Whether the rest of a long page was split after the slider stopped. */
  let settled = false;
  let settling: ReturnType<typeof setTimeout> | undefined;

  function set(element: HTMLElement, property: string, value: string) {
    if (element.style.getPropertyValue(property) === value) return;
    element.style.setProperty(property, value);
    twin.set(element, property, value);
  }

  // Splitting text into words, and putting it back.

  function split(node: Text, pieces: string[], first: number) {
    const nodes = pieces.map((piece, index) => {
      if (/^\s+$/.test(piece)) return document.createTextNode(piece);
      const element = document.createElement('span');
      element.dataset.blendWord = '';
      element.textContent = piece;
      words.push({ element, turn: scatter(first + index) });
      return element;
    });
    node.replaceWith(...nodes);
    restoreText.push(() => {
      const [start, ...rest] = nodes;
      if (!start?.parentNode) return;
      start.replaceWith(node);
      for (const other of rest) other.remove();
    });
  }

  function splitText(everything: boolean) {
    const labels = new Set<Node>(sections.map(({ label }) => label));
    const found: { node: Text; pieces: string[]; first: number; near: boolean }[] = [];
    let count = 0;
    for (const scope of document.querySelectorAll(wordScopes)) {
      const walker = document.createTreeWalker(
        scope,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        (node) =>
          node instanceof Element && (node.matches(notWords) || node.localName.includes('-'))
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT,
      );
      let label: Node | undefined;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (labels.has(node)) label = node;
        if (!(node instanceof Text) || node.data.trim() === '') continue;
        const inLabel = label?.contains(node) ?? false;
        const pieces = node.data.split(inLabel ? /(\s+|)/ : /(\s+|(?<=[-–—/]))/).filter(Boolean);
        const box = node.parentElement?.getBoundingClientRect();
        const near = !box || (box.top < innerHeight * 1.5 && box.bottom > innerHeight * -0.5);
        found.push({ node, pieces, first: count, near: near || inLabel });
        count += pieces.length;
      }
    }
    complete = everything || count < longPage;
    for (const { node, pieces, first, near } of found) {
      if (complete || near) split(node, pieces, first);
    }
    for (const { label } of sections) {
      // Letter by letter is for the eye; the name stays one word.
      if (!label.ariaHidden) label.ariaLabel = names.get(label) ?? '';
    }
    movable = [
      ...words.map(({ element }) => ({ element, inline: true, x: 0, y: 0 })),
      ...Array.from(document.querySelectorAll<HTMLElement>(blocks), (element) => ({
        element,
        inline: false,
        x: 0,
        y: 0,
      })),
    ].filter(
      ({ element }) => element.closest('main, footer') && !element.closest('.section-label'),
    );
  }

  function clearStyles() {
    for (const name of Array.from(root.style)) {
      if (name !== '--theme-share') root.style.removeProperty(name);
    }
    const styled = [
      ...sections.flatMap(({ label, body }) => [label, body]),
      ...measured,
      ...movable.map(({ element }) => element),
      ...words.map(({ element }) => element),
    ];
    for (const element of styled) {
      // Asking first matters: Chromium leaves an empty `style` behind if it's removed unread.
      if (element.hasAttribute('style')) element.removeAttribute('style');
    }
    for (const item of movable) item.x = item.y = 0;
  }

  // What a theme looks like at rest, read off the page.

  function sample(theme: Theme): Sample {
    delete root.dataset.themeBlend;
    clearStyles();
    setTheme(root, theme);
    const style = getComputedStyle(root);
    const scheme = style.colorScheme;
    const tokens = new Map(
      [...colorTokens, ...numberTokens, ...alignmentTokens, ...ruleTokens].map((name) => [
        name,
        style.getPropertyValue(name).trim(),
      ]),
    );
    return {
      tokens,
      dark: scheme.includes('light') ? scheme.includes('dark') && darkOs.matches : true,
      spots: sections.map(({ element, label, body }) => {
        const outer = element.getBoundingClientRect();
        const text = textRect(label);
        const inner = body.getBoundingClientRect();
        const labelStyle = getComputedStyle(label);
        const box = label.getBoundingClientRect();
        const above = box.bottom <= inner.top + 1;
        const sideways = labelStyle.writingMode.startsWith('vertical');
        const free = outer.width - text.width;
        const x = text.left - outer.left;
        return {
          above,
          sideways,
          sticky: labelStyle.position === 'sticky',
          x: above ? (free > 0 ? x / free : 0) : x,
          room: sideways ? Infinity : box.width,
          left: inner.left - outer.left,
          right: outer.right - inner.right,
          top: inner.top - outer.top - Number.parseFloat(getComputedStyle(element).paddingTop),
        };
      }),
      widths: measured.map((element) => Number.parseFloat(getComputedStyle(element).maxWidth)),
      faces: words.map(({ element }) => {
        const { fontFamily, textTransform } = getComputedStyle(element);
        return { family: fontFamily, transform: textTransform };
      }),
    };
  }

  // Where a section label is, and how much room the text leaves it.

  function route(a: Spot, b: Spot, t: number, width: number, w: number, h: number, rem: number) {
    // Only written in one direction: a label above the text heading to a side.
    if (b.above && !a.above) return route(b, a, 1 - t, width, w, h, rem);
    const x = (spot: Spot) => (spot.above ? spot.x * (width - w) : spot.x);
    const angle = (spot: Spot) => (spot.sideways ? -90 : 0);
    const stick = (spot: Spot) => (spot.sticky ? 1 : 0);

    if (a.above && !b.above) {
      // Slide along the top first, and turn once the text has moved out of the way.
      return {
        x: mix(x(a), x(b), ramp(t, 0, 0.5)),
        angle: mix(angle(a), angle(b), ramp(t, 0.7, 1)),
        left: mix(a.left, b.left, ramp(t, 0.05, 0.7)),
        right: mix(a.right, b.right, ramp(t, 0.05, 0.7)),
        top: mix(a.top, b.top, ramp(t, 0.6, 0.95)),
        stick: stick(b) * ramp(t, 0.85, 1),
      };
    }
    const crossing = changesSides(a, b);
    // The text drops a line, the label crosses over it, and the text closes up behind.
    const cross = crossing ? ramp(t, 0.25, 0.75) : ramp(t, 0, 1);
    const lift = crossing ? (h + 1.5 * rem) * ramp(t, 0, 0.25) * (1 - ramp(t, 0.75, 1)) : 0;
    return {
      x: mix(x(a), x(b), cross),
      angle: mix(angle(a), angle(b), cross),
      left: mix(a.left, b.left, cross),
      right: mix(a.right, b.right, cross),
      top: mix(a.top, b.top, cross) + lift,
      stick: stick(a) * (1 - ramp(t, 0, 0.15)) + stick(b) * ramp(t, 0.85, 1),
    };
  }

  const changesSides = (a: Spot, b: Spot) => !a.above && !b.above && a.left > 0 !== b.left > 0;

  /** A long label wraps to stay in the column beside the text, however far it has turned. */
  function labelRoom(a: Spot, b: Spot, t: number, width: number, line: number, rem: number) {
    const bothRooms = mix(a.room, b.room, t);
    const room = Math.min(width, Number.isFinite(bothRooms) ? bothRooms : width);
    const { top, left, angle } = route(a, b, t, width, 0, 0, rem);
    if (top >= line || changesSides(a, b)) return room;
    const turn = (Math.abs(angle) * Math.PI) / 180;
    const beside = (left - 1.5 * rem - line * Math.sin(turn)) / Math.max(Math.cos(turn), 0.01);
    return Math.min(room, Math.max(beside, 0));
  }

  function placeLabels(a: Sample, b: Sample, t: number) {
    const rem = Number.parseFloat(getComputedStyle(root).fontSize);
    const width = sections[0]?.element.clientWidth ?? 0;
    const line = Number.parseFloat(
      sections[0] ? getComputedStyle(sections[0].label).lineHeight : '0',
    );
    for (const [index, { label }] of sections.entries()) {
      const [from, to] = [a.spots[index], b.spots[index]];
      if (from && to)
        set(label, 'max-width', `${String(labelRoom(from, to, t, width, line, rem))}px`);
    }
    const sizes = sections.map(({ label }) => [label.offsetWidth, label.offsetHeight] as const);
    const placed = sections.flatMap(({ element, label, body }, index) => {
      const [from, to] = [a.spots[index], b.spots[index]];
      const [w, h] = sizes[index] ?? [0, 0];
      if (!from || !to) return [];
      const at = route(from, to, t, width, w, h, rem);
      const turn = (Math.abs(at.angle) * Math.PI) / 180;
      const boxWidth = w * Math.cos(turn) + h * Math.sin(turn);
      const boxHeight = w * Math.sin(turn) + h * Math.cos(turn);
      set(body, 'padding', `${String(at.top)}px ${String(at.right)}px 0px ${String(at.left)}px`);
      set(body, 'min-height', `${String(boxHeight)}px`);
      return [{ element, label, body, at, boxHeight, x: at.x + (boxWidth - w) / 2, h }];
    });

    // Sticky positioning is all or nothing, so a label on its way to it follows the scroll by hand.
    const follow = () => {
      const edge = 1.5 * rem;
      const offsets = placed.map(({ body, boxHeight, at }) => {
        if (at.stick === 0) return 0;
        const { top, height } = body.getBoundingClientRect();
        return clamp(edge - top, 0, Math.max(0, height - boxHeight)) * at.stick;
      });
      for (const [index, { label, at, x, h, boxHeight }] of placed.entries()) {
        const y = (offsets[index] ?? 0) + (boxHeight - h) / 2;
        set(
          label,
          'transform',
          `translate(${String(x)}px, ${String(y)}px) rotate(${String(at.angle)}deg)`,
        );
      }
    };
    follow();
    stuck = placed.some(({ at }) => at.stick > 0) ? follow : undefined;
  }

  // Everything that lines up differently in the two themes.

  function align(a: Sample, b: Sample, t: number) {
    const differs = alignmentTokens.some((name) => a.tokens.get(name) !== b.tokens.get(name));
    if (!differs) return;
    const places = (from: Sample) => {
      for (const name of alignmentTokens) set(root, name, from.tokens.get(name) ?? '');
      return movable.map(({ element, inline, x, y }) => {
        const rect = inline ? element.getClientRects()[0] : textOrBox(element);
        return { x: (rect?.x ?? 0) - x, y: (rect?.y ?? 0) - y };
      });
    };
    const before = places(a);
    const after = places(b);
    // Sideways first, then down, so the two ends of the footer never pass through each other.
    const left = 1 - ramp(t, 0, 0.6);
    const down = 1 - ramp(t, 0.6, 1);
    for (const [index, item] of movable.entries()) {
      const [from, to] = [before[index], after[index]];
      if (!from || !to) continue;
      item.x = (from.x - to.x) * left;
      item.y = (from.y - to.y) * down;
      if (item.inline) {
        set(item.element, 'left', `${String(item.x)}px`);
        set(item.element, 'top', `${String(item.y)}px`);
      } else set(item.element, 'translate', `${String(item.x)}px ${String(item.y)}px`);
    }
  }
  const textOrBox = (element: HTMLElement) =>
    element.matches('h3') ? textRect(element) : element.getBoundingClientRect();

  function drawTokens(a: Sample, b: Sample, t: number, sweeping: boolean) {
    const value = (from: Sample, name: string) => from.tokens.get(name) ?? '';
    for (const name of numberTokens) set(root, name, mixNumbers(value(a, name), value(b, name), t));
    // Hyphens change where lines break, which would fight the words' own movement.
    set(root, '--layout-hyphens', 'manual');

    const rule = (from: Sample) => {
      const [width = '0', line = 'solid', ...color] = value(from, '--layout-rule').split(' ');
      // A theme with a drawn rule draws a short one: Paper's is 1.5rem either side of the middle.
      const drawn = /calc\(50% \+ ([\d.]+rem)\)/.exec(value(from, '--layout-rule-image'))?.[1];
      return { width, dashed: line === 'dashed' ? 1 : 0, color: color.join(' '), drawn };
    };
    const [from, to] = [rule(a), rule(b)];
    set(
      root,
      '--layout-rule',
      `${mixNumbers(from.width, to.width, t)} solid var(--blend-rule-color)`,
    );
    const gap = mix(from.dashed, to.dashed, t) * 3;
    const dashes = `repeating-linear-gradient(to right, var(--blend-rule-color) 0 3px, transparent 0 ${String(3 + gap)}px)`;
    const half = mixNumbers(from.drawn ?? '50%', to.drawn ?? '50%', t);
    const short = `linear-gradient(to right, transparent calc(50% - ${half}), var(--blend-rule-color) 0 calc(50% + ${half}), transparent 0)`;
    set(root, '--blend-header-rule', gap > 0 ? dashes : 'none');
    set(root, '--layout-rule-image', gap > 0 ? dashes : (from.drawn ?? to.drawn) ? short : 'none');

    const colors = (dark: number): [string, string][] => [
      ...colorTokens.map((name): [string, string] => [
        name,
        mixColors(value(a, name), value(b, name), dark),
      ]),
      ['--blend-rule-color', mixColors(from.color, to.color, dark)],
    ];
    for (const [name, color] of colors(sweeping ? 0 : t)) root.style.setProperty(name, color);
    if (sweeping) {
      twin.show(t, colors(1), b.dark ? 'dark' : 'light');
    } else twin.hide();
  }

  function draw() {
    const { from, to, amount: t } = blendAt(position);
    if (pair?.from !== from || pair.to !== to) {
      // The copy only hears about changes made one by one.
      twin.hide();
      if (words.length === 0) splitText(false);
      const b = sample(to);
      const a = sample(from);
      pair = { from, to, a, b };
      root.dataset.themeBlend = '';
    }
    const { a, b } = pair;
    const crossing = a.dark !== b.dark && !forcedColors.matches;
    twin.pause();
    if (crossing) twin.prepare();
    drawTokens(a, b, t, crossing);

    for (const [index, { element, turn }] of words.entries()) {
      const [before, after] = [a.faces[index], b.faces[index]];
      const face = t > turn ? after : before;
      if (!before || !after || !face) continue;
      if (before.family !== after.family) set(element, 'font-family', face.family);
      if (before.transform !== after.transform) set(element, 'text-transform', face.transform);
    }
    for (const [index, element] of measured.entries()) {
      const width = mix(a.widths[index] ?? 0, b.widths[index] ?? 0, t);
      set(element, 'max-width', `${String(width)}px`);
    }
    placeLabels(a, b, t);
    align(a, b, t);
    twin.resume();
  }

  function joinText() {
    clearStyles();
    for (const restore of restoreText) restore();
    for (const { label } of sections) label.removeAttribute('aria-label');
    restoreText = [];
    words = [];
    movable = [];
    pair = undefined;
    settled = false;
  }

  function rest(theme: Theme) {
    if (pair) {
      joinText();
      twin.hide();
      stuck = undefined;
      delete root.dataset.themeBlend;
    }
    setTheme(root, theme);
  }

  function settle() {
    if (!pair || complete) return;
    joinText();
    splitText(true);
    settled = true;
    draw();
  }

  function redraw() {
    if (!pair) return;
    pair = undefined;
    draw();
  }
  let width = root.clientWidth;
  addEventListener('resize', () => {
    // Mobile browsers fire this as their toolbars come and go; only a new width changes the layout.
    if (root.clientWidth === width) return;
    width = root.clientWidth;
    redraw();
  });
  for (const query of [wide, darkOs, forcedColors]) query.addEventListener('change', redraw);
  addEventListener('scroll', () => stuck?.(), { passive: true });
  void document.fonts.ready.then(redraw);
  await twin.ready;

  return {
    show(next) {
      position = next;
      const { from, to, amount } = blendAt(position);
      clearTimeout(settling);
      if (amount === 0 || amount === 1) {
        rest(amount === 0 ? from : to);
        return;
      }
      // Moving again on a long page: back to only what's near the screen.
      if (settled) joinText();
      draw();
      if (!complete) settling = setTimeout(settle, settleDelay);
    },
  };
}
