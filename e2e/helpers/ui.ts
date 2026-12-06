import { expect, type Page } from '@playwright/test';

/** Picks an option in an EntityPicker by typing part of its name. */
export async function pick(page: Page, label: string | RegExp, text: string, option?: string | RegExp) {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('textbox', { name: 'Search' }).fill(text);
  await page.getByRole('option', { name: option ?? text }).first().click();
}

/** The text of one column for every row of the table. */
export async function columnTexts(page: Page, table: string, column: number): Promise<string[]> {
  const element = page.getByRole('table', { name: table });
  // Wait for the rows of the latest search, sort or filter, not the old ones.
  await expect(element).not.toHaveAttribute('aria-busy', 'true');
  const rows = element.locator('tbody tr');
  await expect(rows.first()).toBeVisible();
  return rows.locator(`td:nth-child(${column})`).allInnerTexts();
}

/** Waits until a numeric column is sorted the given way, and returns it. */
export async function expectSorted(page: Page, table: string, column: number, order: 'asc' | 'desc', parse = dollars) {
  const sorted = async () => {
    const values = (await columnTexts(page, table, column)).map(parse);
    const expected = [...values].sort((a, b) => (order === 'asc' ? a - b : b - a));
    return values.length > 1 && values.every((v, i) => v === expected[i]);
  };
  await expect.poll(sorted, { message: `${table} column ${column} sorted ${order}` }).toBe(true);
}

/** Dollars from `$12,500`. */
export function dollars(text: string): number {
  return Number(text.replace(/[$,\s]/g, ''));
}

/** Waits for the success message, so the save has reached the server. */
export async function saved(page: Page, message: string) {
  await expect(page.getByText(message).first()).toBeVisible();
}
