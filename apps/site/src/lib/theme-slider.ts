import type { ThemeBlend } from './theme-blend';
import {
  blendAt,
  currentTheme,
  lastPosition,
  nearestTheme,
  readPosition,
  savePosition,
  setTheme,
} from './theme-store';
import { themes } from './themes';

const arrowStep = 0.05;
/** Letting go this close to a theme lands on it. */
const magnet = 0.05;
const dragThreshold = 4;
/** A finger that travels further than this up or down was swiping, not tapping. */
const tapSlop = 10;

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** The header's slider. The blending itself is a separate file, fetched when someone reaches for it. */
export function startThemeSlider(picker: HTMLElement): void {
  const root = document.documentElement;
  const track = picker.querySelector<HTMLElement>('.theme-track');
  const input = picker.querySelector('input');
  const readout = picker.querySelector('.theme-readout');
  const swatches = Array.from(picker.querySelectorAll<HTMLButtonElement>('[data-theme-option]'));
  if (!track || !input || !readout) return;

  const names = swatches.map((swatch) => swatch.textContent.trim());
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let position = themes.indexOf(currentTheme(root));
  let blend: ThemeBlend | undefined;
  let loading: Promise<void> | undefined;
  /** Goes up with every new move, so an older one still in flight knows to stop. */
  let latestMove = 0;

  function load(): Promise<void> {
    loading ??= import('./theme-blend')
      .then(({ createThemeBlend }) => createThemeBlend(root))
      .then(
        (created) => {
          blend = created;
        },
        () => {
          // Offline or blocked: the swatches still switch themes, without the in-between.
          loading = undefined;
        },
      );
    return loading;
  }

  function describe(hovered?: string) {
    const { amount } = blendAt(position);
    const index = Math.min(Math.floor(position), lastPosition - 1);
    const [from = '', to = ''] = names.slice(index, index + 2);
    const percent = Math.round(amount * 100);
    const whole = percent === 0 ? from : percent === 100 ? to : undefined;
    const rest = String(100 - percent);
    if (readout) {
      readout.textContent = hovered ?? whole ?? `${from} ${rest} / ${to} ${String(percent)}`;
    }
    input?.setAttribute('aria-valuetext', whole ?? `${rest}% ${from}, ${String(percent)}% ${to}`);
  }

  function show(next: number) {
    position = next;
    root.style.setProperty('--theme-share', String(position / lastPosition));
    if (input) input.value = String(position);
    for (const [index, swatch] of swatches.entries()) {
      swatch.setAttribute('aria-pressed', String(index === position));
    }
    describe();
    // Last, because the blend copies the slider along with the rest of the page.
    if (blend) blend.show(position);
    else setTheme(root, nearestTheme(position));
  }

  async function loadAndShow() {
    await load();
    show(position);
  }

  function moveTo(next: number) {
    latestMove++;
    show(Math.round(Math.min(lastPosition, Math.max(0, next)) * 100) / 100);
    if (!blend) void loadAndShow();
  }

  async function glideTo(target: number) {
    // Saved up front, so leaving mid-glide still opens the next page on the theme that was picked.
    savePosition(target);
    if (reducedMotion.matches) {
      moveTo(target);
      return;
    }
    const move = ++latestMove;
    await load();
    if (move !== latestMove) return;
    if (!blend) {
      show(target);
      return;
    }
    const from = position;
    const duration = 450 + 350 * Math.abs(target - from);
    let start: number | undefined;
    const frame = (now: number) => {
      if (move !== latestMove) return;
      start ??= now;
      const progress = Math.min(1, (now - start) / duration);
      show(progress === 1 ? target : from + (target - from) * ease(progress));
      if (progress < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function positionAt(clientX: number): number {
    const first = swatches[0]?.getBoundingClientRect();
    const last = swatches.at(-1)?.getBoundingClientRect();
    if (!first || !last) return position;
    const share = (clientX - first.x - first.width / 2) / (last.x - first.x);
    return Math.min(1, Math.max(0, share)) * lastPosition;
  }

  let drag: { x: number; y: number; offset: number; moved: boolean; swatch: number } | undefined;

  track.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const at = positionAt(event.clientX);
    const swatch = swatches.findIndex((button) => button.contains(event.target as Node));
    // Grabbing the thumb off-center shouldn't make it jump.
    const offset = Math.abs(at - position) < 0.2 ? position - at : 0;
    drag = { x: event.clientX, y: event.clientY, offset, moved: false, swatch };
    track.setPointerCapture(event.pointerId);
    void load();
  });
  track.addEventListener('pointermove', (event) => {
    if (!drag || (!drag.moved && Math.abs(event.clientX - drag.x) < dragThreshold)) return;
    drag.moved = true;
    moveTo(positionAt(event.clientX) + drag.offset);
  });
  track.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const { y, moved, swatch } = drag;
    drag = undefined;
    const nearest = Math.round(position);
    if (!moved) {
      if (Math.abs(event.clientY - y) > tapSlop) return;
      void glideTo(swatch >= 0 ? swatch : Math.round(positionAt(event.clientX) * 100) / 100);
    } else if (Math.abs(position - nearest) < magnet) void glideTo(nearest);
    else savePosition(position);
  });
  track.addEventListener('pointercancel', () => {
    if (drag?.moved) savePosition(position);
    drag = undefined;
  });
  // Capturing the pointer sends a mouse's click to the track, so a click that reaches a swatch
  // comes from the keyboard or assistive technology.
  for (const [index, swatch] of swatches.entries()) {
    swatch.addEventListener('click', () => void glideTo(index));
    swatch.addEventListener('pointerenter', () => {
      describe(names[index]);
    });
    swatch.addEventListener('pointerleave', () => {
      describe();
    });
    swatch.addEventListener('focus', () => {
      describe(names[index]);
    });
    swatch.addEventListener('blur', () => {
      describe();
    });
  }

  input.addEventListener('input', () => {
    moveTo(Number(input.value));
    savePosition(position);
  });
  input.addEventListener('keydown', (event) => {
    const steps: Record<string, number> = {
      ArrowRight: arrowStep,
      ArrowUp: arrowStep,
      ArrowLeft: -arrowStep,
      ArrowDown: -arrowStep,
    };
    const stops: Record<string, number> = {
      Home: 0,
      End: lastPosition,
      PageUp: Math.min(lastPosition, Math.floor(position) + 1),
      PageDown: Math.max(0, Math.ceil(position) - 1),
    };
    const step = steps[event.key];
    const stop = stops[event.key];
    if (step !== undefined) {
      moveTo(position + step);
      savePosition(position);
    } else if (stop !== undefined) void glideTo(stop);
    else return;
    event.preventDefault();
  });

  picker.addEventListener('pointerenter', () => void load(), { once: true });
  picker.addEventListener('focusin', () => void load(), { once: true });

  const saved = readPosition();
  if (saved === undefined || Number.isInteger(saved)) {
    show(position);
    return;
  }
  // The page is hidden until a saved mix is in place (see Base.astro), so it never jumps into it.
  position = saved;
  void loadAndShow().then(() => {
    delete root.dataset.themePending;
  });
}
