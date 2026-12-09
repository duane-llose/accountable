import { describe, expect, it } from 'vitest';
import { columnTotals, expectedCents, openTotals } from './pipelineTotals';

describe('pipeline totals', () => {
  it('works out expected revenue as the backend does', () => {
    expect(expectedCents(1_234_500, 25)).toBe(308_625);
    expect(expectedCents(100, 33)).toBe(33);
    expect(expectedCents(150, 1)).toBe(2); // 1.5 cents rounds half up
    expect(expectedCents(149, 1)).toBe(1);
  });

  it('totals a column', () => {
    const cards = [
      { value_cents: 1_000_000, probability: 10 },
      { value_cents: 2_000_000, probability: 10 },
      { value_cents: 1_000_000, probability: 33 },
    ];
    expect(columnTotals(cards)).toEqual({
      count: 3,
      value_cents: 4_000_000,
      expected_cents: 630_000,
    });
    expect(columnTotals([])).toEqual({ count: 0, value_cents: 0, expected_cents: 0 });
  });

  it('leaves Won and Lost out of the open totals', () => {
    const columns = [
      { open: true, cards: [{ value_cents: 1_000_000, probability: 10 }] },
      { open: true, cards: [{ value_cents: 2_000_000, probability: 50 }] },
      { open: false, cards: [{ value_cents: 9_000_000, probability: 100 }] },
      { open: false, cards: [{ value_cents: 7_000_000, probability: 0 }] },
    ];
    expect(openTotals(columns)).toEqual({
      count: 2,
      value_cents: 3_000_000,
      expected_cents: 1_100_000,
    });
  });
});
