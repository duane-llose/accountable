import { expect, test } from '../fixtures';
import { api } from '../helpers/api';
import { pick, saved } from '../helpers/ui';

async function setup() {
  const org = await api.post('/organizations', { name: 'Marlowe Dairies' });
  const contact = await api.post('/contacts', { first_name: 'Ruth', last_name: 'Marlowe', organization_id: org.id });
  const deal = await api.post('/deals', {
    name: 'Cold chain monitoring',
    organization_id: org.id,
    contact_id: contact.id,
    value_cents: 2_500_000,
    close_date: '2026-08-15',
  });
  return { org, contact, deal };
}

test('an activity logged on a deal is linked to the deal and its main contact', async ({ page }) => {
  const { contact, deal } = await setup();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Log activity' }).click();
  const form = page.getByRole('dialog', { name: 'Log activity' });
  await expect(form.getByRole('combobox', { name: 'Deal' })).toHaveText('Cold chain monitoring');
  await expect(form.getByRole('combobox', { name: 'Contact' })).toHaveText('Ruth Marlowe');
  await form.getByRole('radio', { name: 'Call' }).click();
  await form.getByLabel('Description').fill('Ruth wants sensors in both trucks.');
  await form.getByLabel('Follow-up date').fill('2026-06-18');
  await form.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Activity logged');

  const entry = page.getByRole('list', { name: 'Timeline' }).locator('> li').first();
  await expect(entry).toContainText('Ruth wants sensors in both trucks.');
  await expect(entry).toContainText('Ruth Marlowe');
  await expect(entry).toContainText('Jun 18');

  // It shows on the contact's timeline too, linked to the deal.
  await page.getByRole('link', { name: 'Ruth Marlowe' }).first().click();
  await expect(page).toHaveURL(`/contacts/${contact.id}`);
  const onContact = page.getByRole('list', { name: 'Timeline' }).locator('> li').first();
  await expect(onContact).toContainText('Ruth wants sensors in both trucks.');
  await expect(onContact).toContainText('Cold chain monitoring');
});

test('an activity logged on a contact has no deal unless one is picked', async ({ page }) => {
  const { contact, deal } = await setup();
  // Every test in this file makes a "Cold chain monitoring" deal; this one
  // needs a name the picker can find alone.
  await api.patch(`/deals/${deal.id}`, { name: 'Bottling line audit' });
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole('button', { name: 'Log activity' }).click();
  let form = page.getByRole('dialog', { name: 'Log activity' });
  await expect(form.getByRole('combobox', { name: 'Deal' })).toHaveText('Choose a deal');
  await form.getByLabel('Description').fill('Intro over coffee.');
  await form.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Activity logged');

  await page.getByRole('button', { name: 'Log activity' }).click();
  form = page.getByRole('dialog', { name: 'Log activity' });
  await pick(page, 'Deal', 'Bottling line');
  await form.getByRole('radio', { name: 'Email' }).click();
  await form.getByLabel('Description').fill('Sent the cold chain brochure.');
  await form.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Activity logged');

  await expect(page.getByRole('list', { name: 'Timeline' })).toContainText('Sent the cold chain brochure.');
  const descriptions = (await api.get(`/deals/${deal.id}/timeline`)).items.map((e: any) => e.description);
  expect(descriptions).toContain('Sent the cold chain brochure.');
  expect(descriptions).not.toContain('Intro over coffee.');
});

test('a contact or a deal is required', async ({ page }) => {
  const { contact } = await setup();
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole('button', { name: 'Log activity' }).click();
  const form = page.getByRole('dialog', { name: 'Log activity' });
  await form.getByRole('combobox', { name: 'Contact' }).click();
  await page.getByRole('option', { name: 'No contact' }).click();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form.getByText('Choose a contact or a deal.')).toBeVisible();
  await expect(form.getByText('Enter a description.')).toBeVisible();
});

test('editing and deleting an activity', async ({ page }) => {
  const { deal } = await setup();
  await api.post('/activities', { deal_id: deal.id, description: 'First draft of the note.' });
  await page.goto(`/deals/${deal.id}`);
  const timeline = page.getByRole('list', { name: 'Timeline' });
  const entry = timeline.locator('> li').filter({ hasText: 'First draft of the note.' });
  await entry.getByRole('button', { name: 'Edit activity' }).click();
  const form = page.getByRole('dialog', { name: 'Edit activity' });
  await expect(form.getByLabel('Description')).toHaveValue('First draft of the note.');
  await form.getByLabel('Description').fill('Final note.');
  await form.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Activity saved');
  await expect(timeline).toContainText('Final note.');
  await page.reload();
  await expect(timeline).toContainText('Final note.');

  await timeline.locator('> li').filter({ hasText: 'Final note.' }).getByRole('button', { name: 'Delete activity' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('This activity will be deleted.');
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await saved(page, 'Activity deleted');
  await expect(timeline).not.toContainText('Final note.');
  await page.reload();
  await expect(page.getByRole('list', { name: 'Timeline' })).not.toContainText('Final note.');
});

test('marking a follow-up done takes it off the follow-ups, and it can be unmarked', async ({ page }) => {
  const { contact } = await setup();
  const activity = await api.post('/activities', {
    contact_id: contact.id,
    description: 'Chase the signed order form.',
    follow_up_date: '2026-06-12',
  });
  const overdueIds = async () => (await api.get('/follow-ups')).overdue.items.map((a: any) => a.id);
  expect(await overdueIds()).toContain(activity.id);

  await page.goto(`/contacts/${contact.id}`);
  const box = page.getByRole('checkbox', { name: 'Mark follow-up on Jun 12 done' });
  await expect(box).not.toBeChecked();
  await box.click();
  await saved(page, 'Follow-up done');
  await expect(box).toBeChecked();
  await expect.poll(overdueIds).not.toContain(activity.id);

  await box.click();
  await saved(page, 'Follow-up reopened');
  await expect(box).not.toBeChecked();
  await expect.poll(overdueIds).toContain(activity.id);
});

test('timelines load 30 entries at a time', async ({ page }) => {
  const { contact } = await setup();
  for (let i = 1; i <= 35; i++) {
    const day = String(1 + (i % 28)).padStart(2, '0');
    await api.post('/activities', { contact_id: contact.id, description: `Note ${i}`, occurred_at: `2026-05-${day}T09:${String(i).padStart(2, '0')}:00Z` });
  }
  await page.goto(`/contacts/${contact.id}`);
  const entries = page.getByRole('list', { name: 'Timeline' }).locator('> li');
  await expect(entries).toHaveCount(30);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(entries).toHaveCount(35);
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0);
});
