import type { TestAdapter } from '@mikekeegan/test-adapter';
import { expectTypeOf, test } from 'vitest';
import {
  unblockButtonDom,
  unblockButtonPlaywright,
  type UnblockButtonApi,
  type LocatorLike,
} from '../src/index';

test('offers the same API to Vitest and Playwright', () => {
  expectTypeOf(unblockButtonDom).toExtend<TestAdapter<HTMLElement, UnblockButtonApi>>();
  expectTypeOf(unblockButtonPlaywright).toExtend<TestAdapter<LocatorLike, UnblockButtonApi>>();
});
