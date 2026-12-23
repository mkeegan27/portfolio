import { themeStorageKey, themes, type Theme } from './themes';

// A place on the theme slider: 0 is the first theme, 1 the second, and 0.5 is halfway between them.

export const lastPosition = themes.length - 1;

export function isTheme(value: unknown): value is Theme {
  return themes.some((theme) => theme === value);
}

export function currentTheme(root: HTMLElement): Theme {
  const { theme } = root.dataset;
  return isTheme(theme) ? theme : 'default';
}

export function setTheme(root: HTMLElement, theme: Theme): void {
  if (theme === 'default') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

/** The themes a position sits between, and how far it is from the first to the second. */
export function blendAt(position: number): { from: Theme; to: Theme; amount: number } {
  const clamped = Math.min(lastPosition, Math.max(0, position));
  const index = Math.min(Math.floor(clamped), lastPosition - 1);
  return {
    from: themes[index] ?? 'default',
    to: themes[index + 1] ?? 'default',
    amount: Math.round((clamped - index) * 1000) / 1000,
  };
}

export function nearestTheme(position: number): Theme {
  const { from, to, amount } = blendAt(position);
  return amount < 0.5 ? from : to;
}

/** `ink` on a theme, `signal/default/0.4` between two. Names, so reordering themes is safe. */
export function formatPosition(position: number): string {
  const { from, to, amount } = blendAt(position);
  if (amount === 0) return from;
  return amount === 1 ? to : `${from}/${to}/${String(amount)}`;
}

/** Undefined for anything that isn't a place on today's slider. */
export function parsePosition(saved: string | null): number | undefined {
  const [from, to, amount] = (saved ?? '').split('/');
  if (!isTheme(from)) return undefined;
  const index = themes.indexOf(from);
  if (to === undefined) return index;
  const between = Number(amount);
  return themes[index + 1] === to && between > 0 && between < 1 ? index + between : undefined;
}

export function readPosition(): number | undefined {
  try {
    return parsePosition(localStorage.getItem(themeStorageKey));
  } catch {
    return undefined;
  }
}

export function savePosition(position: number): void {
  try {
    localStorage.setItem(themeStorageKey, formatPosition(position));
  } catch {
    // Storage can be blocked; the theme still applies for this page view.
  }
}
