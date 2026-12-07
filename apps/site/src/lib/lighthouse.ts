// The score only exists after the deploy job has run Lighthouse on the finished build, so the
// footer gets a marker that `scripts/stamp-lighthouse.ts` swaps for the score, or removes.
export const lighthouseMarker = '<!--lighthouse-->';

export const lighthouseReportPath = '/lighthouse';

export interface LighthouseRun {
  url: string;
  htmlPath: string;
  performance: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/**
 * The representative run for a page from a Lighthouse CI `manifest.json`, or `undefined` when
 * there isn't one, so a failed or partial run can never put a number in the footer.
 */
export function representativeRun(manifest: unknown, pathname: string): LighthouseRun | undefined {
  if (!Array.isArray(manifest)) return undefined;
  for (const entry of manifest as unknown[]) {
    if (!isRecord(entry) || entry.isRepresentativeRun !== true) continue;
    const { url, htmlPath, summary } = entry;
    if (typeof url !== 'string' || !URL.canParse(url)) continue;
    if (new URL(url).pathname !== pathname) continue;
    const performance = isRecord(summary) ? summary.performance : undefined;
    if (typeof htmlPath !== 'string' || typeof performance !== 'number') return undefined;
    return { url, htmlPath, performance };
  }
  return undefined;
}

/** Swaps the footer marker for the score, or removes it when there's no score to show. */
export function stampLighthouse(html: string, performance: number | undefined): string {
  const item =
    performance === undefined
      ? ''
      : `<li><a href="${lighthouseReportPath}">lighthouse ${String(Math.round(performance * 100))}</a></li>`;
  return html.replaceAll(lighthouseMarker, item);
}

/**
 * Lighthouse runs on the built files behind a local server, so its report names a localhost URL.
 * The files are the ones that ship, so the report points at the live site instead.
 */
export function rewriteReportUrls(html: string, testedUrl: string, site: string): string {
  const { origin } = new URL(testedUrl);
  const live = site.replace(/\/$/, '');
  return html.replaceAll(`${origin}/index.html`, `${live}/`).replaceAll(origin, live);
}
