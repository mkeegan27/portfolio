import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import { createElement as h } from 'react';
import satori from 'satori';
import { shareImageSize } from './share-meta';

// Satori can't read CSS custom properties or oklch(), so these are the Default theme's light
// tokens (packages/tokens/src/primitives.css) converted to sRGB. Change them together.
const color = {
  background: '#f9fafb',
  text: '#13161b',
  muted: '#3b4047',
  border: '#d1d4da',
  accent: '#0060c1',
} as const;

// The four presets as the header's swatches show them, Default first and selected.
const swatches = [
  { fill: '#f9fafb', edge: '#d1d4da' },
  { fill: '#faf5ea', edge: '#e7ddcc' },
  { fill: '#091018', edge: '#091018' },
  { fill: '#ffffff', edge: '#d1d1d1' },
] as const;

// The site's own mono face. Satori reads WOFF but not WOFF2, so these come from the same
// @fontsource release the tokens package self-hosts.
const require = createRequire(import.meta.url);
const fontFile = (weight: 400 | 500) =>
  readFile(
    require.resolve(
      `@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-${String(weight)}-normal.woff`,
    ),
  );

let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500 }[]> | undefined;
const loadFonts = () =>
  (fonts ??= Promise.all(
    ([400, 500] as const).map(async (weight) => ({
      name: 'IBM Plex Mono',
      data: await fontFile(weight),
      weight,
    })),
  ));

export interface ShareImageContent {
  title: string;
  description: string;
  /** The page's absolute URL; its host and path label the card. */
  url: string;
}

function card({ title, description, url }: ShareImageContent) {
  const { host, pathname } = new URL(url);
  return h(
    'div',
    {
      style: {
        width: shareImageSize.width,
        height: shareImageSize.height,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        padding: '72px 80px',
        backgroundColor: color.background,
        color: color.text,
        fontFamily: 'IBM Plex Mono',
      },
    },
    h(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: 32,
          borderBottom: `2px solid ${color.border}`,
          fontSize: 28,
        },
      },
      h(
        'div',
        { style: { display: 'flex' } },
        h('span', { style: { color: color.muted } }, host),
        pathname === '/' ? null : h('span', { style: { color: color.accent } }, pathname),
      ),
      h(
        'div',
        { style: { display: 'flex', gap: 14 } },
        ...swatches.map(({ fill, edge }, index) =>
          h('div', {
            key: fill,
            style: {
              width: 36,
              height: 36,
              borderRadius: 6,
              backgroundColor: fill,
              border: index === 0 ? `3px solid ${color.text}` : `2px solid ${edge}`,
            },
          }),
        ),
      ),
    ),
    h(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          flexGrow: 1,
          width: '100%',
          gap: 28,
        },
      },
      h(
        'div',
        {
          style: {
            fontSize: title.length > 24 ? 64 : 80,
            fontWeight: 500,
            lineHeight: 1.1,
            letterSpacing: '-0.03em',
          },
        },
        title,
      ),
      h(
        'div',
        {
          style: {
            // A long description stops at three lines with an ellipsis instead of pushing the title off.
            display: 'block',
            lineClamp: 3,
            fontSize: 30,
            lineHeight: 1.5,
            color: color.muted,
          },
        },
        description,
      ),
    ),
  );
}

/** A 1200 × 630 PNG share card in the site's Default theme. */
export async function renderShareImage(content: ShareImageContent): Promise<Buffer> {
  const svg = await satori(card(content), { ...shareImageSize, fonts: await loadFonts() });
  return new Resvg(svg, { fitTo: { mode: 'width', value: shareImageSize.width } }).render().asPng();
}
