import lighthouse from '../../lighthouserc.json';

type Assertion = readonly (string | { minScore?: number; maxNumericValue?: number })[];

const assertions: Readonly<Record<string, Assertion>> = lighthouse.ci.assert.assertions;

function threshold(key: string): number {
  const options = assertions[key]?.[1];
  const value =
    typeof options === 'object' ? (options.minScore ?? options.maxNumericValue) : undefined;
  if (value === undefined) throw new Error(`lighthouserc.json has no threshold for ${key}`);
  return value;
}

// Read from the Lighthouse CI config, so the colophon can't drift from what CI enforces.
export const budgets = {
  performance: threshold('categories:performance') * 100,
  lcpSeconds: threshold('largest-contentful-paint') / 1000,
  cls: threshold('cumulative-layout-shift'),
  tbtMs: threshold('total-blocking-time'),
  scriptKb: threshold('resource-summary:script:size') / 1024,
  fontKb: threshold('resource-summary:font:size') / 1024,
};
