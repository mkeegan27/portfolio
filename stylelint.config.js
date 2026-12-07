// System colors are what forced-colors styles are written with, so they're allowed as raw values.
const keywords = [
  '0',
  'auto',
  'none',
  'inherit',
  'initial',
  'unset',
  'currentcolor',
  'transparent',
  'Canvas',
  'CanvasText',
  'LinkText',
  'VisitedText',
  'ActiveText',
  'ButtonFace',
  'ButtonText',
  'ButtonBorder',
  'Field',
  'FieldText',
  'Highlight',
  'HighlightText',
  'GrayText',
  'Mark',
  'MarkText',
];

/** @type {import('stylelint').Config} */
export default {
  extends: ['stylelint-config-standard'],
  // Build output is minified and generated; lint the source.
  ignoreFiles: ['**/dist/**', '**/.astro/**', '**/.lighthouseci/**'],
  plugins: ['stylelint-declaration-strict-value', 'stylelint-plugin-use-baseline'],
  rules: {
    'plugin/use-baseline': true,
    'scale-unlimited/declaration-strict-value': [
      [
        '/color$/',
        'fill',
        'stroke',
        'background',
        'font',
        'font-family',
        'font-size',
        'line-height',
        '/^(margin|padding|gap|inset|row-gap|column-gap)/',
        '/radius$/',
        '/^transition/',
        '/^animation/',
      ],
      {
        // Functions count as raw values too, so `rgb(…)` can't sneak past.
        ignoreFunctions: false,
        ignoreValues: keywords.map((keyword) => `/^${keyword}$/i`),
      },
    ],
  },
  overrides: [
    {
      files: ['**/*.astro'],
      customSyntax: 'postcss-html',
    },
    {
      // Tokens are where raw values live.
      files: ['packages/tokens/**/*.css'],
      rules: { 'scale-unlimited/declaration-strict-value': null },
    },
  ],
};
