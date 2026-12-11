# @mikekeegan/tokens

## 0.2.1

### Patch Changes

- 8046451: The mono stack falls back to Menlo, DejaVu Sans Mono or Consolas scaled to IBM Plex Mono's metrics, so text no longer reflows when Plex finishes loading.

## 0.2.0

### Minor Changes

- 6cb9497: Add layout tokens, so a theme preset can move the page around as well as recolor it. Paper now sets the page as one centered column, Signal as an asymmetric grid with sideways section labels, and Ink with section labels as sticky notes in a right-hand margin.

## 0.1.0

### Minor Changes

- 3375c4c: Self-host IBM Plex Mono (Latin, 400 and 500) as the monospace font.
- 3375c4c: Add the Ink and Signal theme presets.
- 3375c4c: Add `data-theme-preview` to scope a theme to one element, for swatches and preview cards.

### Patch Changes

- e2bad0a: Publish under the MIT license. The bundled IBM Plex Mono files stay under the SIL Open Font License.
