import { describe, expect, test } from 'vitest';
import { listCaseStudies, workHref } from './case-studies';

const entry = (id: string, published: string, draft = false) => ({
  id,
  data: { published: new Date(published), draft },
});

const entries = [
  entry('older', '2026-03-01'),
  entry('draft', '2027-01-15', true),
  entry('newer', '2026-11-20'),
];

describe('listCaseStudies', () => {
  test('lists the newest case study first', () => {
    const ids = listCaseStudies(entries, { includeDrafts: true }).map(({ id }) => id);
    expect(ids).toEqual(['draft', 'newer', 'older']);
  });

  test('leaves drafts out unless asked for them', () => {
    const ids = listCaseStudies(entries, { includeDrafts: false }).map(({ id }) => id);
    expect(ids).toEqual(['newer', 'older']);
  });
});

describe('workHref', () => {
  const project = (body: string, url?: string) => ({ id: 'parity', body, data: { url } });

  test('links a project with a written case study to its page', () => {
    expect(workHref(project('Notes.', 'https://example.com'))).toBe('/work/parity');
  });

  test('links a project without one to the project itself', () => {
    expect(workHref(project('  \n', 'https://example.com'))).toBe('https://example.com');
  });

  test('has no link when there is neither', () => {
    expect(workHref(project(''))).toBeUndefined();
  });
});
