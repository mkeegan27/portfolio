import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/**
 * Axe for the page as it is now.
 *
 * Firefox 159 can crash while a script reads a form's `ariaLabelledByElements`, which axe does. The
 * site only ever sets the attributes, and axe reads those when the properties aren't there. So in
 * Firefox the properties are taken away first, and axe still checks the same labels.
 */
export async function axe(page: Page): Promise<AxeBuilder> {
  if (page.context().browser()?.browserType().name() === 'firefox') {
    for (const frame of page.frames()) {
      await frame.evaluate(() => {
        for (const name of Object.keys(Element.prototype)) {
          if (/^aria\w+Elements?$/.test(name)) Reflect.deleteProperty(Element.prototype, name);
        }
      });
    }
  }
  return new AxeBuilder({ page });
}
