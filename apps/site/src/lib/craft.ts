export interface CraftComponent {
  slug: string;
  title: string;
  summary: string;
  /** The npm package it ships as. */
  pkg: string;
}

export const craftComponents: readonly CraftComponent[] = [
  {
    slug: 'unblock-button',
    title: 'Unblock button',
    // Placeholder until Mike writes it.
    summary:
      "A button that can't be disabled without saying why, and a press always leads somewhere.",
    pkg: '@mikekeegan/unblock-button',
  },
];
