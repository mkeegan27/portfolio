import { themeStorageKey, themes, type Theme } from './themes';

export function isTheme(value: unknown): value is Theme {
  return themes.some((theme) => theme === value);
}

export function currentTheme(root: HTMLElement): Theme {
  const { theme } = root.dataset;
  return isTheme(theme) ? theme : 'default';
}

export function applyTheme(root: HTMLElement, theme: Theme): void {
  if (theme === 'default') delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    localStorage.setItem(themeStorageKey, theme);
  } catch {
    // Storage can be blocked; the theme still applies for this page view.
  }
}
