import { expect, test } from '../fixtures';

test('the app opens on the dashboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Dashboard' })).toHaveClass(/active/);
  await expect(page.getByText(/Local data · v\d/)).toBeVisible();
});

test('every section shows sample data, and the sidebar marks where you are', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation');
  await expect(page.getByRole('list', { name: 'Recent activity' }).locator('> li')).toHaveCount(7);

  for (const [name, table, total] of [
    ['Organizations', 'Organizations', '30 organizations'],
    ['Contacts', 'Contacts', '120 contacts'],
    ['Deals', 'Deals', '80 deals'],
  ]) {
    await nav.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(nav.getByRole('link', { name })).toHaveClass(/active/);
    await expect(page.getByRole('table', { name: table }).locator('tbody tr')).not.toHaveCount(0);
    await expect(page.getByText(total)).toBeVisible();
  }

  await nav.getByRole('link', { name: 'Pipeline' }).click();
  await expect(nav.getByRole('link', { name: 'Pipeline' })).toHaveClass(/active/);
  await expect(page.locator('[data-deal-id]').first()).toBeVisible();
});

test('record URLs survive a refresh and the Back button', async ({ page }) => {
  await page.goto('/deals');
  const first = page.getByRole('table', { name: 'Deals' }).locator('tbody tr').first().getByRole('link').first();
  const name = await first.textContent();
  await first.click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  const url = page.url();
  await expect(page.getByRole('heading', { level: 1, name: name! })).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole('heading', { level: 1, name: name! })).toBeVisible();

  await page.getByRole('link', { name: /^Deals$/ }).last().click();
  await expect(page).toHaveURL('/deals');
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole('heading', { level: 1, name: name! })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/deals');
  await expect(page.getByRole('table', { name: 'Deals' })).toBeVisible();
});

test('an unknown address shows Page not found, inside the app', async ({ page }) => {
  await page.goto('/nowhere');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Dashboard' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to the dashboard' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
});
