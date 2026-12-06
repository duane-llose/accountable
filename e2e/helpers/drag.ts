/** Drags a pipeline card with real mouse steps, so dnd-kit's pointer sensor
 * activates (Playwright's `dragTo` is too quick for it). */
import type { Locator, Page } from '@playwright/test';

type Target =
  /** Drop just above this card. */
  | { before: Locator }
  /** Drop at the bottom of this column, such as 'won'. */
  | { endOf: string };

async function box(locator: Locator) {
  const b = await locator.boundingBox();
  if (!b) throw new Error('Element is not visible');
  return b;
}

export async function dragCard(page: Page, card: Locator, target: Target) {
  await card.scrollIntoViewIfNeeded();
  const from = await box(card);
  // Held by its centre, the dragged card's middle follows the pointer.
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };

  let to: { x: number; y: number };
  if ('before' in target) {
    const b = await box(target.before);
    to = { x: b.x + b.width / 2, y: b.y + 2 };
  } else {
    const list = page.locator(`[data-column="${target.endOf}"]`);
    const cards = list.locator('[data-deal-id]');
    const count = await cards.count();
    const l = await box(list);
    if (count === 0) {
      to = { x: l.x + l.width / 2, y: l.y + 12 };
    } else {
      const last = await box(cards.nth(count - 1));
      to = { x: last.x + last.width / 2, y: last.y + last.height - 3 };
    }
  }

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 12, start.y + 4, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 20 });
  // A last small move, so the drop place is worked out at the target.
  await page.mouse.move(to.x, to.y + 1, { steps: 2 });
  await page.mouse.up();
}
