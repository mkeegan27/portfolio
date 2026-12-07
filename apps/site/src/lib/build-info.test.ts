import { describe, expect, test } from 'vitest';
import { getBuildInfo } from './build-info';

const now = new Date('2026-12-07T12:00:00Z');
const fromGit = () => 'abc1234';

describe('getBuildInfo', () => {
  test('uses the CI run number and commit when CI provides them', () => {
    const info = getBuildInfo({ GITHUB_RUN_NUMBER: '142', GITHUB_SHA: 'def5678' }, now, fromGit);
    expect(info).toEqual({ number: '142', commit: 'def5678', builtAt: now });
  });

  test('falls back to the local git commit outside CI', () => {
    expect(getBuildInfo({}, now, fromGit)).toEqual({
      number: undefined,
      commit: 'abc1234',
      builtAt: now,
    });
  });

  test('leaves the commit out when there is no git history', () => {
    expect(getBuildInfo({}, now, () => undefined).commit).toBeUndefined();
  });
});
