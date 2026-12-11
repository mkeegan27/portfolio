import type { TestAdapter } from '@mikekeegan/test-adapter';
import { expectTypeOf, test } from 'vitest';
import {
  dialogStackDom,
  dialogStackPlaywright,
  type DialogStackApi,
  type LocatorLike,
} from '../src/index';

test('offers the same API to Vitest and Playwright', () => {
  expectTypeOf(dialogStackDom).toExtend<TestAdapter<HTMLElement, DialogStackApi>>();
  expectTypeOf(dialogStackPlaywright).toExtend<TestAdapter<LocatorLike, DialogStackApi>>();
});
