// Runs in the deploy job after `lhci collect` and `lhci upload`: publishes the home page's report
// at /lighthouse and puts its score in every footer. Any missing piece leaves the footer item out.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import {
  type LighthouseRun,
  lighthouseMarker,
  representativeRun,
  rewriteReportUrls,
  stampLighthouse,
} from '../src/lib/lighthouse.ts';

const dist = new URL('../dist/', import.meta.url);
// Matches `site` in astro.config.ts.
const site = 'https://mikekeegan.com';
const manifestPath = new URL('../.lighthouseci/manifest.json', import.meta.url);

async function publishReport(): Promise<LighthouseRun | undefined> {
  try {
    const manifest: unknown = JSON.parse(await readFile(manifestPath, 'utf8'));
    const run = representativeRun(manifest, '/index.html');
    if (run === undefined) throw new Error('no representative run for /index.html');
    const report = await readFile(run.htmlPath, 'utf8');
    await writeFile(new URL('lighthouse.html', dist), rewriteReportUrls(report, run.url, site));
    return run;
  } catch (error) {
    console.warn(`No Lighthouse score this build: ${String(error)}`);
    return undefined;
  }
}

const run = await publishReport();
const pages = (await readdir(dist, { recursive: true })).filter((file) => file.endsWith('.html'));
for (const page of pages) {
  const url = new URL(page, dist);
  const html = await readFile(url, 'utf8');
  if (html.includes(lighthouseMarker)) {
    await writeFile(url, stampLighthouse(html, run?.performance));
  }
}
if (run !== undefined) {
  console.log(`Lighthouse performance ${String(Math.round(run.performance * 100))}`);
}
