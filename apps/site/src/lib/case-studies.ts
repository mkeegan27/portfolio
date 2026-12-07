interface Dated {
  data: { published: Date; draft: boolean };
}

export function listCaseStudies<T extends Dated>(
  entries: readonly T[],
  { includeDrafts }: { includeDrafts: boolean },
): T[] {
  return entries
    .filter((entry) => includeDrafts || !entry.data.draft)
    .toSorted((a, b) => b.data.published.getTime() - a.data.published.getTime());
}
