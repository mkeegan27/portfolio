interface Dated {
  data: { published: Date; draft: boolean };
}

interface Linkable {
  id: string;
  body?: string;
  data: { url?: string | undefined };
}

export function listCaseStudies<T extends Dated>(
  entries: readonly T[],
  { includeDrafts }: { includeDrafts: boolean },
): T[] {
  return entries
    .filter((entry) => includeDrafts || !entry.data.draft)
    .toSorted((a, b) => b.data.published.getTime() - a.data.published.getTime());
}

/** A project gets its own page at /work/<id> once its case study is written. */
export function hasCaseStudy(entry: Pick<Linkable, 'body'>): boolean {
  return (entry.body ?? '').trim() !== '';
}

/** Where a project's title links: its case study once written, else the project itself. */
export function workHref(entry: Linkable): string | undefined {
  return hasCaseStudy(entry) ? `/work/${entry.id}` : entry.data.url;
}
