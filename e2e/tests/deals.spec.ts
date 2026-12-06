import { expect, test } from '../fixtures';
import { api } from '../helpers/api';
import { columnTexts, expectSorted, pick, saved } from '../helpers/ui';

test('add, find, sort, edit and delete a deal', async ({ page }) => {
  await api.post('/organizations', { name: 'Ottergrove Logistics' });
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await dialog.getByLabel('Name').fill('Ottergrove scanners');
  await pick(page, 'Organization', 'Ottergrove');
  await dialog.getByLabel('Stage').selectOption({ label: 'Proposal' });
  await expect(dialog.getByLabel('Probability of close')).toHaveValue('50');
  await dialog.getByLabel('Value (USD)').fill('42000');
  await dialog.getByLabel('Close date').fill('2026-07-20');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Deal saved');

  await page.reload();
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('ottergrove');
  const row = page.getByRole('table', { name: 'Deals' }).getByRole('row', { name: /Ottergrove scanners/ });
  await expect(row).toContainText('Proposal');
  await expect(row).toContainText('$42,000');
  await expect(row).toContainText('50%');
  await expect(row).toContainText('$21,000');
  await expect(row).toContainText('Jul 20, 2026');

  await page.getByRole('button', { name: 'Edit Ottergrove scanners' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit deal' });
  await edit.getByLabel('Stage').selectOption({ label: 'Negotiation' });
  await edit.getByLabel('Value (USD)').fill('50000');
  await edit.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Deal saved');
  await page.reload();
  await expect(row).toContainText('Negotiation');
  await expect(row).toContainText('75%');
  await expect(row).toContainText('$37,500');

  await page.getByRole('button', { name: 'Delete Ottergrove scanners' }).click();
  await page.getByRole('alertdialog', { name: 'Delete Ottergrove scanners?' }).getByRole('button', { name: 'Delete' }).click();
  await saved(page, 'Deal deleted');
  await page.reload();
  await expect(page.getByText('No deals match this search.')).toBeVisible();
});

test('sorting by value both ways', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Value (USD)' }).click();
  await expect(page).toHaveURL(/sort=value/);
  await expectSorted(page, 'Deals', 5, 'asc');
  await page.getByRole('button', { name: 'Value (USD)' }).click();
  await expect(page).toHaveURL(/order=desc/);
  await expectSorted(page, 'Deals', 5, 'desc');
});

test('the Open, Won and Lost filter', async ({ page }) => {
  await page.goto('/deals');
  for (const [label, stages] of [
    ['Won', ['Won']],
    ['Lost', ['Lost']],
    ['Open', ['New', 'Qualified', 'Proposal', 'Negotiation']],
  ] as const) {
    await page.getByRole('radio', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`state=${label.toLowerCase()}`));
    await expect
      .poll(async () => (await columnTexts(page, 'Deals', 4)).every((s) => (stages as readonly string[]).includes(s)))
      .toBe(true);
  }
});

test('a late deal shows its Late badge', async ({ page }) => {
  const late = (await api.get('/deals?state=open&sort=close_date&page_size=200')).items.filter((d: any) => d.late);
  expect(late.length).toBe(5);
  await page.goto(`/deals?state=open&search=${encodeURIComponent(late[0].name)}`);
  const row = page.getByRole('table', { name: 'Deals' }).getByRole('row').filter({ hasText: late[0].organization.name }).first();
  await expect(row.getByText('Late')).toBeVisible();
  await expect(row.locator('.late-date')).toBeVisible();
});
