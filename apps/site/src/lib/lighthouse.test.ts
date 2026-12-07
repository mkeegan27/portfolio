import { describe, expect, test } from 'vitest';
import {
  lighthouseMarker,
  representativeRun,
  rewriteReportUrls,
  stampLighthouse,
} from './lighthouse';

const run = (url: string, isRepresentativeRun: boolean, performance: unknown = 0.98) => ({
  url,
  isRepresentativeRun,
  htmlPath: `/runner/.lighthouseci/${String(isRepresentativeRun)}.html`,
  jsonPath: '/runner/.lighthouseci/report.json',
  summary: { performance, accessibility: 1 },
});

describe('representativeRun', () => {
  test('picks the representative run for the page', () => {
    const manifest = [
      run('http://localhost:5000/index.html', false, 0.9),
      run('http://localhost:5000/work.html', true, 0.97),
      run('http://localhost:5000/index.html', true, 0.98),
    ];
    expect(representativeRun(manifest, '/index.html')).toEqual({
      url: 'http://localhost:5000/index.html',
      htmlPath: '/runner/.lighthouseci/true.html',
      performance: 0.98,
    });
  });

  test('finds nothing when the page has no representative run', () => {
    const manifest = [run('http://localhost:5000/index.html', false)];
    expect(representativeRun(manifest, '/index.html')).toBeUndefined();
  });

  test('finds nothing when the run has no performance score', () => {
    const manifest = [run('http://localhost:5000/index.html', true, null)];
    expect(representativeRun(manifest, '/index.html')).toBeUndefined();
  });

  test('finds nothing in a manifest that is not a list of runs', () => {
    expect(representativeRun(undefined, '/index.html')).toBeUndefined();
    expect(representativeRun({ runs: [] }, '/index.html')).toBeUndefined();
    expect(representativeRun(['oops', null], '/index.html')).toBeUndefined();
  });
});

describe('stampLighthouse', () => {
  const footer = `<ul><li>js 0.6 kB</li>${lighthouseMarker}<li>build 12</li></ul>`;

  test('shows the score as a link to the report', () => {
    expect(stampLighthouse(footer, 0.98)).toBe(
      '<ul><li>js 0.6 kB</li><li><a href="/lighthouse">lighthouse 98</a></li><li>build 12</li></ul>',
    );
  });

  test('rounds the score to a whole number', () => {
    expect(stampLighthouse(lighthouseMarker, 0.996)).toContain('lighthouse 100');
  });

  test('leaves the item out when there is no score', () => {
    expect(stampLighthouse(footer, undefined)).toBe('<ul><li>js 0.6 kB</li><li>build 12</li></ul>');
  });
});

describe('rewriteReportUrls', () => {
  const tested = 'http://localhost:5000/index.html';

  test('names the live home page instead of the local server', () => {
    const html = '{"finalDisplayedUrl":"http://localhost:5000/index.html"}';
    expect(rewriteReportUrls(html, tested, 'https://mikekeegan.com/')).toBe(
      '{"finalDisplayedUrl":"https://mikekeegan.com/"}',
    );
  });

  test('points asset URLs at the live site', () => {
    const html = '"url":"http://localhost:5000/_astro/Base.css"';
    expect(rewriteReportUrls(html, tested, 'https://mikekeegan.com')).toBe(
      '"url":"https://mikekeegan.com/_astro/Base.css"',
    );
  });

  test('leaves other local servers alone', () => {
    const html = '"http://localhost:7333"';
    expect(rewriteReportUrls(html, tested, 'https://mikekeegan.com')).toBe(html);
  });
});
