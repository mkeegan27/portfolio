import type { TestAdapter } from '@mikekeegan/test-adapter';
import { expectTypeOf, test } from 'vitest';
import {
  explainedButtonDom,
  explainedButtonPlaywright,
  type ExplainedButtonApi,
  type LocatorLike,
} from '../src/index';

test('offers the same API to Vitest and Playwright', () => {
  expectTypeOf(explainedButtonDom).toExtend<TestAdapter<HTMLElement, ExplainedButtonApi>>();
  expectTypeOf(explainedButtonPlaywright).toExtend<TestAdapter<LocatorLike, ExplainedButtonApi>>();
});
