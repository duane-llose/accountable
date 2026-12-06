import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { api } from '../helpers/api';
import { saved } from '../helpers/ui';

/** The app's short money format: $950, $12.5k, $1.93M. */
function short(cents: number): string {
  const amount = cents / 100;
  const trim = (v: number, d: number) => v.toFixed(d).replace(/\.?0+$/, '');
  if (amount < 1000) return `$${amount}`;
  if (amount < 999_950) return `$${trim(amount / 1000, 1)}k`;
  return `$${trim(amount / 1_000_000, 2)}M`;
}

const dollars = (cents: number) => `$${(cents / 100).toLocaleString('en-US')}`;
const tile = (page: Page, label: string) => page.getByRole('region', { name: label, exact: true });
const nav = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name });

test('the tiles show the figures from the server', async ({ page }) => {
  const data = await api.get('/dashboard');
  await page.goto('/');
  await expect(page.getByText('Monday, June 15, 2026')).toBeVisible();
  const t = data.tiles;
  await expect(tile(page, 'Open pipeline')).toContainText(short(t.open_pipeline.value_cents));
  await expect(tile(page, 'Open pipeline')).toContainText(`${t.open_pipeline.count} open deals`);
  await expect(tile(page, 'Expected revenue')).toContainText(short(t.expected_cents));
  await expect(tile(page, 'Won this month')).toContainText(short(t.won_this_month.value_cents));
  await expect(tile(page, 'Won this month')).toContainText(`May ${short(t.won_this_month.last_month_value_cents)}`);
  await expect(tile(page, 'Follow-ups due')).toContainText(`${t.follow_ups.overdue} overdue`);
  await expect(tile(page, 'Follow-ups due')).toContainText(
    `${t.follow_ups.today} due today · ${t.follow_ups.upcoming} in the next 7 days`,
  );
  // Overdue follow-ups are in Raspberry.
  await expect(tile(page, 'Follow-ups due').locator('.tile-alert')).toBeVisible();

  await expect(page.getByTestId('late-figure')).toContainText(`${data.late.count} open deals`);
  await expect(page.getByTestId('late-figure')).toContainText(dollars(data.late.value_cents));
  await expect(page.getByTestId('closing-figure')).toContainText(dollars(data.closing_this_month.value_cents));
  const recent = page.getByRole('list', { name: 'Recent activity' }).locator('> li');
  await expect(recent).toHaveCount(7);
});

test('winning a deal raises Won this month and this month on the charts, without a reload', async ({ page }) => {
  const org = await api.post('/organizations', { name: 'Dashboard Winner Ltd' });
  await api.post('/deals', {
    name: 'Big win',
    organization_id: org.id,
    stage: 'negotiation',
    value_cents: 12_345_600,
    close_date: '2026-06-30',
  });
  const before = await api.get('/dashboard');
  const june = before.months.at(-1);

  await page.goto('/');
  await expect(tile(page, 'Won this month')).toContainText(short(before.tiles.won_this_month.value_cents));
  // Count page loads, to show the rest happens without one.
  let loads = 0;
  page.on('load', () => loads++);

  await nav(page, 'Deals').click();
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('Big win');
  await page.getByRole('link', { name: 'Big win' }).click();
  await page.getByRole('radio', { name: 'Won' }).click();
  await saved(page, 'Moved to Won');
  await nav(page, 'Dashboard').click();

  const won = before.tiles.won_this_month.value_cents + 12_345_600;
  await expect(tile(page, 'Won this month')).toContainText(short(won));
  await expect(tile(page, 'Won this month')).toContainText(`${before.tiles.won_this_month.count + 1} deals so far`);

  const revenue = page.getByRole('region', { name: 'Revenue won by month' });
  await revenue.getByRole('button', { name: 'View as table' }).click();
  const juneRow = revenue.getByRole('row', { name: /June 2026/ });
  await expect(juneRow).toContainText(dollars(june.won_value_cents + 12_345_600));
  await expect(juneRow).toContainText(String(june.won_count + 1));

  const deals = page.getByRole('region', { name: 'Deals won by month' });
  await deals.getByRole('button', { name: 'View as table' }).click();
  await expect(deals.getByRole('row', { name: /June 2026/ })).toContainText(String(june.won_count + 1));
  expect(loads).toBe(0);
});

test('a new follow-up shows in its group, and ticking it takes it off', async ({ page }) => {
  const org = await api.post('/organizations', { name: 'Follow Up Foods' });
  const contact = await api.post('/contacts', { first_name: 'Greta', last_name: 'Followup', organization_id: org.id });
  await page.goto('/');
  const today = page.getByRole('region', { name: 'Due today' });
  await expect(today).toBeVisible();
  const before = Number(await today.locator('.fu-heading .mono').textContent());

  await page.getByRole('button', { name: 'Log activity' }).click();
  const form = page.getByRole('dialog', { name: 'Log activity' });
  await form.getByRole('combobox', { name: 'Contact' }).click();
  await page.getByRole('textbox', { name: 'Search' }).fill('Greta');
  await page.getByRole('option', { name: /Greta Followup/ }).click();
  await form.getByRole('radio', { name: 'Call' }).click();
  await form.getByLabel('Description').fill('Ring Greta about the renewal');
  await form.getByLabel('Follow-up date').fill('2026-06-15');
  await form.getByRole('button', { name: 'Save' }).click();
  await saved(page, 'Activity logged');

  const row = today.getByRole('listitem').filter({ hasText: 'Ring Greta about the renewal' });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Jun 15');
  await expect(today.locator('.fu-heading .mono')).toHaveText(String(before + 1));
  await expect(tile(page, 'Follow-ups due')).toContainText(`${before + 1} due today`);
  // It shows in recent activity too.
  await expect(page.getByRole('list', { name: 'Recent activity' })).toContainText('Call with Greta Followup');

  await row.getByRole('checkbox').click();
  await saved(page, 'Follow-up done');
  await expect(row).toHaveCount(0);
  await expect(today.locator('.fu-heading .mono')).toHaveText(String(before));

  // An overdue one goes under Overdue, and a later one under Next 7 days.
  await api.post('/activities', { contact_id: contact.id, description: 'Overdue chase', follow_up_date: '2026-06-10' });
  await api.post('/activities', { contact_id: contact.id, description: 'Next week check', follow_up_date: '2026-06-19' });
  await page.reload();
  await expect(page.getByRole('region', { name: 'Overdue' })).toContainText('Overdue chase');
  await expect(page.getByRole('region', { name: 'Next 7 days' })).toContainText('Next week check');
});

test('every chart has a tooltip with exact figures and a table view', async ({ page }) => {
  const data = await api.get('/dashboard');
  await page.goto('/');

  // Revenue line: hover over the middle of the plot.
  const revenue = page.getByRole('region', { name: 'Revenue won by month' });
  const plot = (await revenue.getByRole('img').boundingBox())!;
  await page.mouse.move(plot.x + plot.width * 0.5, plot.y + plot.height * 0.5);
  await expect(revenue.locator('.chart-tip')).toBeVisible();
  await expect(revenue.locator('.chart-tip')).toContainText(/\d{4}/);
  await expect(revenue.locator('.chart-tip')).toContainText(/\$[\d,]+ · \d+ deals?/);

  const deals = page.getByRole('region', { name: 'Deals won by month' });
  const bars = (await deals.getByRole('img').boundingBox())!;
  await page.mouse.move(bars.x + bars.width * 0.5, bars.y + bars.height * 0.7);
  await expect(deals.locator('.chart-tip')).toContainText(/deals? won/);

  const stages = page.getByRole('region', { name: 'Open pipeline by stage' });
  await stages.locator('.seg-part').first().hover();
  const first = data.pipeline_by_stage.find((s: { value_cents: number }) => s.value_cents > 0);
  await expect(stages.locator('.chart-tip')).toContainText(dollars(first.value_cents));

  const funnel = page.getByRole('region', { name: 'Sales funnel' });
  await funnel.locator('.funnel-row').first().hover();
  await expect(funnel.locator('.chart-tip')).toContainText(dollars(data.funnel[0].value_cents));

  // Table views, and back.
  for (const [name, rows] of [
    ['Revenue won by month', 12],
    ['Deals won by month', 12],
    ['Open pipeline by stage', 4],
    ['Sales funnel', 5],
  ] as const) {
    const panel = page.getByRole('region', { name });
    await panel.getByRole('button', { name: 'View as table' }).click();
    await expect(panel.getByRole('table').locator('tbody tr')).toHaveCount(rows);
    await panel.getByRole('button', { name: 'View as chart' }).click();
    await expect(panel.getByRole('table')).toHaveCount(0);
  }

  // A stage opens the pipeline.
  await stages.locator('.seg-part').first().click();
  await expect(page).toHaveURL('/pipeline');
});
