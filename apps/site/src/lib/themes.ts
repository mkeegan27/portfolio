export const themes = ['default', 'paper', 'ink', 'signal'] as const;

export type Theme = (typeof themes)[number];

export const themeStorageKey = 'theme';
