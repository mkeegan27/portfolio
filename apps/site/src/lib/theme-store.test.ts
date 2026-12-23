import { expect, test } from 'vitest';
import { blendAt, formatPosition, nearestTheme, parsePosition } from './theme-store';
import { themes } from './themes';

test('saves a theme by its name and reads it back', () => {
  for (const [index, theme] of themes.entries()) {
    expect(formatPosition(index)).toBe(theme);
    expect(parsePosition(theme)).toBe(index);
  }
});

test('saves a mix as its two themes and reads it back', () => {
  expect(formatPosition(1.42)).toBe('signal/default/0.42');
  expect(parsePosition('signal/default/0.42')).toBe(1.42);
});

test('ignores a saved value that is not on the slider', () => {
  const notOnSlider = [null, '', 'gone', 'paper/ink/0.5', 'paper/signal', 'paper/signal/2'];
  for (const saved of notOnSlider) expect(parsePosition(saved)).toBeUndefined();
});

test('finds the themes on either side of a position', () => {
  expect(blendAt(0)).toEqual({ from: 'paper', to: 'signal', amount: 0 });
  expect(blendAt(3)).toEqual({ from: 'default', to: 'ink', amount: 1 });
  expect(blendAt(9)).toEqual({ from: 'default', to: 'ink', amount: 1 });
  expect(nearestTheme(1.4)).toBe('signal');
  expect(nearestTheme(1.6)).toBe('default');
});
