import { expect, test } from '../fixtures';
import { api } from '../helpers/api';
import { pick, saved } from '../helpers/ui';

test('an organization page shows its details, contacts, deals and timeline', async ({ page }) => {
  const org = await api.post('/organizations', {
    name: 'Ravensworth Mills',
    website: 'ravensworth.example',
    industry: 'Manufacturing',
    notes: 'Two sites, one buyer.',
  });
  const contact = await api.post('/contacts', { first_name: 'Iris', last_name: 'Fenwick', job_title: 'Plant Manager', organization_id: org.id });
  const deal = await api.post('/deals', {
    name: 'Line sensors',
    organization_id: org.id,
    contact_id: contact.id,
    stage: 'proposal',
    value_cents: 4_000_000,
    close_date: '2026-07-31',
  });
  await api.post('/activities', { contact_id: contact.id, type: 'call', description: 'Walked the floor with Iris.' });

  await page.goto('/organizations?search=ravensworth');
  await page.getByRole('link', { name: 'Ravensworth Mills' }).click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Ravensworth Mills' })).toBeVisible();
  const website = page.getByRole('link', { name: 'ravensworth.example' });
  await expect(website).toHaveAttribute('href', 'https://ravensworth.example');
  await expect(website).toHaveAttribute('target', '_blank');
  await expect(page.getByText('Two sites, one buyer.')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Contacts' })).toContainText('Iris Fenwick');
  const deals = page.getByRole('list', { name: 'Deals' });
  await expect(deals).toContainText('Line sensors');
  await expect(deals).toContainText('Proposal');
  await expect(deals).toContainText('$40,000');

  // Activities and stage changes on its contacts and deals, newest first.
  const timeline = page.getByRole('list', { name: 'Timeline' });
  await expect(timeline.locator('> li')).toHaveCount(2);
  await expect(timeline.locator('> li').first()).toContainText('Walked the floor with Iris.');
  await expect(timeline.locator('> li').nth(1)).toContainText('Deal created at Proposal');

  // A refresh stays on the page (R2).
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Ravensworth Mills' })).toBeVisible();

  // Add contact and Add deal start with this organization (R14).
  await page.getByRole('button', { name: 'Add contact' }).click();
  const contactForm = page.getByRole('dialog', { name: 'Add contact' });
  await expect(contactForm.getByRole('combobox', { name: 'Organization' })).toHaveText('Ravensworth Mills');
  await contactForm.getByLabel('First name').fill('Owen');
  await contactForm.getByLabel('Last name').fill('Pike');
  await contactForm.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Contact saved');
  await expect(page.getByRole('list', { name: 'Contacts' })).toContainText('Owen Pike');

  await page.getByRole('button', { name: 'Add deal' }).click();
  const dealForm = page.getByRole('dialog', { name: 'Add deal' });
  await expect(dealForm.getByRole('combobox', { name: 'Organization' })).toHaveText('Ravensworth Mills');
  await dealForm.getByLabel('Name').fill('Spare parts contract');
  await dealForm.getByLabel('Value (USD)').fill('12000');
  await dealForm.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Deal saved');
  await expect(page.getByRole('list', { name: 'Deals' })).toContainText('Spare parts contract');
  await expect(page.getByText('2 open deals')).toBeVisible();
  expect(deal.id).toBeGreaterThan(0);
});

test('a contact page shows their details and deals, and edits in place', async ({ page }) => {
  const org = await api.post('/organizations', { name: 'Thistledown Clinics' });
  const contact = await api.post('/contacts', {
    first_name: 'Mara',
    last_name: 'Quill',
    email: 'mara.quill@thistledown.example',
    phone: '(555) 410-2290',
    job_title: 'Practice Manager',
    status: 'qualified',
    organization_id: org.id,
  });
  await api.post('/deals', { name: 'Booking system', organization_id: org.id, contact_id: contact.id, value_cents: 900_000, close_date: '2026-08-01' });

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Mara Quill' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'mara.quill@thistledown.example' })).toHaveAttribute(
    'href',
    'mailto:mara.quill@thistledown.example',
  );
  await expect(page.getByText('(555) 410-2290')).toBeVisible();
  await page.getByRole('link', { name: 'Thistledown Clinics' }).first().click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);
  await page.goBack();
  await expect(page.getByRole('list', { name: 'Deals' })).toContainText('Booking system');

  await page.getByRole('button', { name: 'Edit' }).click();
  const form = page.getByRole('dialog', { name: 'Edit contact' });
  await form.getByLabel('Status').selectOption({ label: 'Customer' });
  await form.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Contact saved');
  await expect(page.locator('.record-facts')).toContainText('Customer');
});

test('deleting from a record page goes back to its table', async ({ page }) => {
  const org = await api.post('/organizations', { name: 'Ferncastle Supply' });
  const contact = await api.post('/contacts', { first_name: 'Ned', last_name: 'Ferncastle', organization_id: org.id });
  const deal = await api.post('/deals', { name: 'Ferncastle racking', organization_id: org.id, value_cents: 100_000, close_date: '2026-07-01' });

  for (const [path, name, table] of [
    [`/deals/${deal.id}`, 'Ferncastle racking', '/deals'],
    [`/contacts/${contact.id}`, 'Ned Ferncastle', '/contacts'],
    [`/organizations/${org.id}`, 'Ferncastle Supply', '/organizations'],
  ]) {
    await page.goto(path);
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('alertdialog', { name: `Delete ${name}?` }).getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL(table);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  expect(await api.status(`/organizations/${org.id}`)).toBe(404);
});

test('a record that does not exist says so, with a way back', async ({ page, problems }) => {
  await page.goto('/deals/999999');
  await expect(page.getByText('Deal not found.')).toBeVisible();
  await page.getByRole('link', { name: 'Deals' }).last().click();
  await expect(page).toHaveURL('/deals');
  // The browser logs the 404 itself; that one is expected here.
  const expected = problems.filter((p) => p.includes('status of 404'));
  expect(expected).toHaveLength(1);
  problems.splice(problems.indexOf(expected[0]), 1);
});

test('the deal page shows its details and moves stage with the stage control', async ({ page }) => {
  const org = await api.post('/organizations', { name: 'Quayside Ferries' });
  const contact = await api.post('/contacts', { first_name: 'Jon', last_name: 'Bryce', organization_id: org.id });
  const deal = await api.post('/deals', {
    name: 'Ticketing upgrade',
    organization_id: org.id,
    contact_id: contact.id,
    value_cents: 6_000_000,
    close_date: '2026-06-01',
  });

  await page.goto(`/deals/${deal.id}`);
  const header = page.locator('.record-header');
  await expect(header.getByText('Late')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Jon Bryce' })).toHaveAttribute('href', `/contacts/${contact.id}`);
  const details = page.locator('.detail-list');
  await expect(details).toContainText('10%');
  await expect(details).toContainText('$6,000');

  await page.getByRole('radio', { name: 'Negotiation' }).click();
  await saved(page, 'Moved to Negotiation');
  await expect(details).toContainText('75%');
  await expect(details).toContainText('$45,000');
  await expect(page.getByRole('radio', { name: 'Negotiation' })).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('radio', { name: 'Won' }).click();
  await saved(page, 'Moved to Won');
  await expect(details).toContainText('100%');
  await expect(details).toContainText('Jun 15, 2026');
  await expect(header.getByText('Late')).toHaveCount(0);
  const timeline = page.getByRole('list', { name: 'Timeline' });
  await expect(timeline.locator('> li').first()).toContainText('Moved from Negotiation to Won');
  await expect(timeline.locator('> li').nth(1)).toContainText('Moved from New to Negotiation');

  await page.reload();
  await expect(page.getByRole('radio', { name: 'Won' })).toHaveAttribute('aria-checked', 'true');
  const stored = await api.get(`/deals/${deal.id}`);
  expect(stored).toMatchObject({ stage: 'won', probability: 100, close_date: '2026-06-15' });
});

test('editing a deal from its page', async ({ page }) => {
  const org = await api.post('/organizations', { name: 'Brackenridge Vets' });
  const deal = await api.post('/deals', { name: 'Clinic tablets', organization_id: org.id, value_cents: 500_000, close_date: '2026-09-01' });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  const form = page.getByRole('dialog', { name: 'Edit deal' });
  await form.getByLabel('Name').fill('Clinic tablets, phase 1');
  await pick(page, 'Organization', 'Brackenridge');
  await form.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Deal saved');
  await expect(page.getByRole('heading', { level: 1, name: 'Clinic tablets, phase 1' })).toBeVisible();
});
