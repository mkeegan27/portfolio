export const themes = ['default', 'paper'] as const;

export type Theme = (typeof themes)[number];

export const themeStorageKey = 'theme';
