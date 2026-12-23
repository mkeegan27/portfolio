/**
 * In slider order: neighbors blend into each other. This order crosses between light and dark only
 * once, whether Default is following a light or a dark OS.
 */
export const themes = ['paper', 'signal', 'default', 'ink'] as const;

export type Theme = (typeof themes)[number];

export const themeStorageKey = 'theme';
