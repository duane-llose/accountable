import { expect, test } from '../fixtures';
import { api } from '../helpers/api';
import { expectSorted, saved } from '../helpers/ui';

test('add, find, edit and delete an organization, each holding after a refresh', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await dialog.getByLabel('Name').fill('Zephyr Analytics');
  await dialog.getByLabel('Website').fill('zephyr.example');
  await dialog.getByLabel('Industry').fill('Technology');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Organization saved');

  await page.reload();
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('zephyr');
  await expect(page).toHaveURL(/search=zephyr/);
  const table = page.getByRole('table', { name: 'Organizations' });
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table.getByRole('link', { name: 'Zephyr Analytics' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('searchbox', { name: 'Search organizations' })).toHaveValue('zephyr');
  await expect(table.locator('tbody tr')).toHaveCount(1);

  await page.getByRole('button', { name: 'Edit Zephyr Analytics' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit organization' });
  await expect(edit.getByLabel('Website')).toHaveValue('zephyr.example');
  await edit.getByLabel('Name').fill('Zephyr Insights');
  await edit.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Organization saved');
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('zephyr');
  await expect(table.getByRole('link', { name: 'Zephyr Insights' })).toBeVisible();
  await page.reload();
  await expect(table.getByRole('link', { name: 'Zephyr Insights' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete Zephyr Insights' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete Zephyr Insights?' });
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await saved(page, 'Organization deleted');
  await expect(page.getByText('No organizations match "zephyr".')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No organizations match "zephyr".')).toBeVisible();
});

test('the name is required', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Enter a name.')).toBeVisible();
});

test('sorting by a column heading, ascending then descending', async ({ page }) => {
  await page.goto('/organizations');
  const heading = page.getByRole('button', { name: 'Open pipeline (USD)' });
  await heading.click();
  await expect(page).toHaveURL(/sort=open_pipeline/);
  await expectSorted(page, 'Organizations', 6, 'asc');
  await heading.click();
  await expect(page).toHaveURL(/order=desc/);
  await expect(page.getByRole('columnheader', { name: 'Open pipeline (USD)' })).toHaveAttribute('aria-sort', 'descending');
  await expectSorted(page, 'Organizations', 6, 'desc');
  await page.reload();
  await expectSorted(page, 'Organizations', 6, 'desc');
});

test('deleting shows the real counts, keeps the contacts and removes the deals', async ({ page }) => {
  const org = await api.post('/organizations', { name: 'Larkspur Freight' });
  const ann = await api.post('/contacts', { first_name: 'Ann', last_name: 'Larkspur', organization_id: org.id });
  await api.post('/contacts', { first_name: 'Ben', last_name: 'Larkspur', organization_id: org.id });
  const deal = await api.post('/deals', {
    name: 'Larkspur rollout',
    organization_id: org.id,
    value_cents: 1_000_000,
    close_date: '2026-08-01',
  });
  await api.post('/activities', { deal_id: deal.id, description: 'Only on the deal' });
  await api.post('/activities', { deal_id: deal.id, contact_id: ann.id, description: 'Shared with Ann' });

  await page.goto('/organizations?search=larkspur');
  await page.getByRole('button', { name: 'Delete Larkspur Freight' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete Larkspur Freight?' });
  await expect(confirm).toContainText('Its 2 contacts will be kept, with no organization.');
  await expect(confirm).toContainText('Its 1 deal will be deleted, with 1 activity linked only to it.');
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await saved(page, 'Organization deleted');

  const contacts = await api.get('/contacts?search=larkspur');
  expect(contacts.items.map((c: any) => [c.name, c.organization])).toEqual([
    ['Ann Larkspur', null],
    ['Ben Larkspur', null],
  ]);
  expect(await api.status(`/deals/${deal.id}`)).toBe(404);
  const timeline = await api.get(`/contacts/${ann.id}/timeline`);
  expect(timeline.items.map((e: any) => e.description)).toEqual(['Shared with Ann']);
});
