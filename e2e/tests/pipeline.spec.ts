import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { api } from '../helpers/api';
import { dragCard } from '../helpers/drag';
import { saved } from '../helpers/ui';

const card = (page: Page, id: number) => page.locator(`[data-deal-id="${id}"]`).first();
const column = (page: Page, stage: string) => page.getByRole('region', { name: new RegExp(`^${stage} column$`, 'i') });
const columnIds = async (page: Page, stage: string) =>
  (await page.locator(`[data-column="${stage}"] [data-deal-id]`).evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.dealId))));
const serverIds = async (stage: string) =>
  (await api.get('/pipeline')).columns.find((c: any) => c.stage === stage).cards.map((c: any) => c.id);

// Made on first use: the database is reset at the start of the file's first
// test, after any beforeAll.
let orgId: number | undefined;

async function newDeal(name: string, stage = 'new', value = 1_000_000, close_date = '2026-08-01') {
  orgId ??= (await api.post('/organizations', { name: 'Pipeline Test Co' })).id;
  return api.post('/deals', { name, organization_id: orgId, stage, value_cents: value, close_date });
}

function moneyText(cents: number) {
  return `$${(cents / 100).toLocaleString('en-US')}`;
}

test('dragging to another column changes stage and totals at once, and holds after a refresh', async ({ page }) => {
  const deal = await newDeal('Drag across', 'qualified', 2_000_000);
  const before = await api.get('/pipeline');
  const col = (b: any, s: string) => b.columns.find((c: any) => c.stage === s);

  await page.goto('/pipeline');
  await expect(card(page, deal.id)).toBeVisible();

  // Hold the server's reply, to see the board change before it arrives.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/deals/*/move', async (route) => {
    await gate;
    await route.fallback();
  });

  const target = page.locator('[data-column="proposal"] [data-deal-id]').first();
  await dragCard(page, card(page, deal.id), { before: target });

  const proposal = column(page, 'Proposal');
  await expect(proposal.getByTestId('column-count')).toHaveText(`${col(before, 'proposal').totals.count + 1} deals`);
  await expect(proposal.getByTestId('column-value')).toHaveText(moneyText(col(before, 'proposal').totals.value_cents + 2_000_000));
  await expect(column(page, 'Qualified').getByTestId('column-count')).toHaveText(`${col(before, 'qualified').totals.count - 1} deals`);
  // Moving from 25% to 50% adds $5,000 of expected revenue to the open totals.
  await expect(page.getByTestId('open-expected')).toHaveText(moneyText(before.open_totals.expected_cents + 500_000));
  await expect(page.getByTestId('open-count')).toHaveText(String(before.open_totals.count));
  expect((await api.get(`/deals/${deal.id}`)).stage).toBe('qualified');

  release();
  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe('proposal');
  expect((await serverIds('proposal'))[0]).toBe(deal.id);
  expect((await api.get(`/deals/${deal.id}`)).probability).toBe(50);

  await page.reload();
  await expect.poll(async () => (await columnIds(page, 'proposal'))[0]).toBe(deal.id);
  // The deals list agrees.
  await page.goto('/deals?search=Drag%20across');
  const row = page.getByRole('table', { name: 'Deals' }).getByRole('row', { name: /Drag across/ });
  await expect(row).toContainText('Proposal');
  await expect(row).toContainText('50%');
  // And the deal's timeline has the stage change.
  const timeline = await api.get(`/deals/${deal.id}/timeline`);
  expect(timeline.items[0]).toMatchObject({ kind: 'stage_change', from_stage: 'qualified', to_stage: 'proposal' });
});

test('dragging within a column, lower and higher, holds after a refresh', async ({ page }) => {
  const a = await newDeal('Order A', 'negotiation');
  const b = await newDeal('Order B', 'negotiation');
  const c = await newDeal('Order C', 'negotiation');
  await page.goto('/pipeline');
  const tail = (ids: number[]) => ids.filter((id) => [a.id, b.id, c.id].includes(id));
  await expect.poll(async () => tail(await columnIds(page, 'negotiation'))).toEqual([a.id, b.id, c.id]);

  // A goes lower: after C, at the bottom of the column.
  await dragCard(page, card(page, a.id), { endOf: 'negotiation' });
  await expect.poll(async () => tail(await serverIds('negotiation'))).toEqual([b.id, c.id, a.id]);

  // C goes higher: above B.
  await dragCard(page, card(page, c.id), { before: card(page, b.id) });
  await expect.poll(async () => tail(await serverIds('negotiation'))).toEqual([c.id, b.id, a.id]);

  await page.reload();
  await expect.poll(async () => tail(await columnIds(page, 'negotiation'))).toEqual([c.id, b.id, a.id]);
  expect((await api.get(`/deals/${a.id}`)).stage).toBe('negotiation');
});

test('dropping on Won closes the deal today and takes it out of the open totals', async ({ page }) => {
  const deal = await newDeal('Win me', 'negotiation', 3_000_000, '2026-06-01');
  await page.goto('/pipeline');
  const before = await api.get('/pipeline');
  await expect(card(page, deal.id).getByText('Late', { exact: true })).toBeVisible();

  await dragCard(page, card(page, deal.id), { endOf: 'won' });
  await expect(page.getByTestId('open-count')).toHaveText(String(before.open_totals.count - 1));
  await expect(page.getByTestId('open-value')).toHaveText(moneyText(before.open_totals.value_cents - 3_000_000));
  await expect(card(page, deal.id).getByText('Late', { exact: true })).toHaveCount(0);
  await expect(card(page, deal.id).locator('.deal-card-date')).toHaveText('Jun 15');

  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe('won');
  expect(await api.get(`/deals/${deal.id}`)).toMatchObject({ probability: 100, close_date: '2026-06-15' });
  await page.reload();
  await expect.poll(async () => (await columnIds(page, 'won')).at(-1)).toBe(deal.id);
});

test('Add deal in a column starts at that stage, at the bottom', async ({ page }) => {
  await newDeal('Makes the organization');
  await page.goto('/pipeline');
  await column(page, 'Qualified').getByRole('button', { name: 'Add deal in Qualified' }).click();
  const form = page.getByRole('dialog', { name: 'Add deal' });
  await expect(form.getByLabel('Stage')).toHaveValue('qualified');
  await expect(form.getByLabel('Probability of close')).toHaveValue('25');
  await form.getByLabel('Name').fill('Added from the board');
  await form.getByRole('combobox', { name: 'Organization' }).click();
  await page.getByRole('textbox', { name: 'Search' }).fill('Pipeline Test');
  await page.getByRole('option', { name: /Pipeline Test Co/ }).click();
  await form.getByLabel('Value (USD)').fill('7000');
  await form.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Deal saved');
  const last = page.locator('[data-column="qualified"] [data-deal-id]').last();
  await expect(last).toContainText('Added from the board');
  await expect(last).toContainText('$7,000');
});

test('late cards stand out', async ({ page }) => {
  const late = await newDeal('Running late', 'proposal', 500_000, '2026-06-10');
  await page.goto('/pipeline');
  const c = card(page, late.id);
  await expect(c.getByText('Late', { exact: true })).toBeVisible();
  const color = await c.locator('.deal-card-date').evaluate((el) => getComputedStyle(el).color);
  const raspberry = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--raspberry-text)';
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  });
  expect(color).toBe(raspberry);
});

test('cards move with the keyboard, and Escape cancels', async ({ page }) => {
  const deal = await newDeal('Keyboard mover', 'new');
  await page.goto('/pipeline');
  await card(page, deal.id).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await serverIds('proposal'))[0]).toBe(deal.id);
  expect((await api.get(`/deals/${deal.id}`)).stage).toBe('proposal');

  await card(page, deal.id).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  expect((await api.get(`/deals/${deal.id}`)).stage).toBe('proposal');
  expect((await columnIds(page, 'proposal'))[0]).toBe(deal.id);

  // Enter opens the deal.
  await card(page, deal.id).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/deals/${deal.id}`);
});

test('a refused move goes back, with an error message', async ({ page, problems }) => {
  const deal = await newDeal('Refused move', 'new');
  await page.goto('/pipeline');
  await expect(card(page, deal.id)).toBeVisible();
  const before = await columnIds(page, 'new');
  const openBefore = await page.getByTestId('open-expected').textContent();
  await page.route('**/api/deals/*/move', (route) => route.fulfill({ status: 500, json: { detail: 'Something went wrong.' } }));

  await dragCard(page, card(page, deal.id), { endOf: 'lost' });
  await expect(page.getByText("Couldn't move the deal, so it's back where it was.")).toBeVisible();
  await expect.poll(() => columnIds(page, 'new')).toEqual(before);
  await expect(page.getByTestId('open-expected')).toHaveText(openBefore!);
  expect((await api.get(`/deals/${deal.id}`)).stage).toBe('new');

  const expected = problems.filter((p) => p.includes('status of 500'));
  expect(expected).toHaveLength(1);
  problems.splice(problems.indexOf(expected[0]), 1);
});

test('Won and Lost link to all their deals', async ({ page }) => {
  await page.goto('/pipeline');
  await column(page, 'Won').getByRole('link', { name: 'See all in Deals' }).click();
  await expect(page).toHaveURL('/deals?state=won');
});
