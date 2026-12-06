import { expect, test } from '../fixtures';
import { api } from '../helpers/api';
import { columnTexts, pick, saved } from '../helpers/ui';

async function addContact(page: import('@playwright/test').Page, first: string, last: string, status: string, org?: string) {
  await page.getByRole('button', { name: 'Add contact' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add contact' });
  await dialog.getByLabel('First name').fill(first);
  await dialog.getByLabel('Last name').fill(last);
  await dialog.getByLabel('Email').fill(`${first}.${last}@quarry.example`.toLowerCase());
  await dialog.getByLabel('Job title').fill('Operations Director');
  if (org) await pick(page, 'Organization', org);
  await dialog.getByLabel('Status').selectOption({ label: status });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Contact saved');
}

test('add a lead, a qualified contact and a customer, then find, edit and delete', async ({ page }) => {
  await api.post('/organizations', { name: 'Quarrystone Works' });
  await page.goto('/contacts');
  await addContact(page, 'Ada', 'Quarrel', 'Lead');
  await addContact(page, 'Bo', 'Quarrel', 'Qualified', 'Quarrystone');
  await addContact(page, 'Cy', 'Quarrel', 'Customer', 'Quarrystone');

  await page.reload();
  const search = page.getByRole('searchbox', { name: 'Search contacts' });
  await search.fill('quarrel');
  const table = page.getByRole('table', { name: 'Contacts' });
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await expect.poll(() => columnTexts(page, 'Contacts', 4)).toEqual(['Lead', 'Qualified', 'Customer']);

  // Sort by status, then the other way.
  await page.getByRole('button', { name: 'Status' }).click();
  await expect(page).toHaveURL(/sort=status/);
  await expect.poll(() => columnTexts(page, 'Contacts', 4)).toEqual(['Lead', 'Qualified', 'Customer']);
  await page.getByRole('button', { name: 'Status' }).click();
  await expect(page).toHaveURL(/order=desc/);
  await expect.poll(() => columnTexts(page, 'Contacts', 4)).toEqual(['Customer', 'Qualified', 'Lead']);

  // Edit
  await page.getByRole('button', { name: 'Edit Ada Quarrel' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit contact' });
  await expect(edit.getByLabel('First name')).toHaveValue('Ada');
  await edit.getByLabel('Status').selectOption({ label: 'Qualified' });
  await edit.getByLabel('Phone').fill('(555) 201-3344');
  await edit.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Contact saved');
  await page.reload();
  await expect(table.getByRole('row', { name: /Ada Quarrel/ })).toContainText('(555) 201-3344');
  await expect(table.getByRole('row', { name: /Ada Quarrel/ })).toContainText('Qualified');

  // Delete
  await page.getByRole('button', { name: 'Delete Cy Quarrel' }).click();
  await page.getByRole('alertdialog', { name: 'Delete Cy Quarrel?' }).getByRole('button', { name: 'Delete' }).click();
  await saved(page, 'Contact deleted');
  await page.reload();
  await expect(table.locator('tbody tr')).toHaveCount(2);
});

test('the status filter and search survive a refresh', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('radio', { name: 'Customer' }).click();
  await expect(page).toHaveURL(/status=customer/);
  await expect.poll(async () => new Set(await columnTexts(page, 'Contacts', 4))).toEqual(new Set(['Customer']));

  const all = await api.get('/contacts?status=customer&page_size=1');
  await expect(page.getByText(`${all.total} contacts`)).toBeVisible();

  const first = (await columnTexts(page, 'Contacts', 1))[0];
  const lastName = first.split(' ').at(-1)!;
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill(lastName);
  await expect(page).toHaveURL(new RegExp(`search=${lastName}`));
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Customer' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toHaveValue(lastName);
  await expect.poll(async () => new Set(await columnTexts(page, 'Contacts', 4))).toEqual(new Set(['Customer']));
  await expect.poll(async () => (await columnTexts(page, 'Contacts', 1)).every((n) => n.includes(lastName))).toBe(true);
});

test('names are required and the email is checked', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add contact' });
  await dialog.getByLabel('Email').fill('nope');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Enter a first name.')).toBeVisible();
  await expect(dialog.getByText('Enter a last name.')).toBeVisible();
  await expect(dialog.getByText('Enter a valid email address.')).toBeVisible();
});
