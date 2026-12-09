import type { TestAdapter } from '@mikekeegan/test-adapter';
import { expectTypeOf, test } from 'vitest';
import {
  srCaptionsDom,
  srCaptionsPlaywright,
  type LocatorLike,
  type SrCaptionsApi,
} from '../src/index';

test('offers the same API to Vitest and Playwright', () => {
  expectTypeOf(srCaptionsDom).toExtend<TestAdapter<HTMLElement, SrCaptionsApi>>();
  expectTypeOf(srCaptionsPlaywright).toExtend<TestAdapter<LocatorLike, SrCaptionsApi>>();
});
