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
    summary:
      'Disabled buttons are a dead end. This one always tells people what to do next, so they never feel stuck.',
    pkg: '@mikekeegan/unblock-button',
  },
  {
    slug: 'dialog-stack',
    title: 'Dialog stack',
    summary:
      "Dialogs shouldn't be stacked without some careful considerations. This component attempts to make those considerations to simplify dialog implementation.",
    pkg: '@mikekeegan/dialog-stack',
  },
];
