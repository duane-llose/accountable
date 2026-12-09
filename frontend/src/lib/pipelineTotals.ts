/** Column and open totals from cards: the same formula as the backend
 * (`rules.expected_cents`), so the board's figures can change the moment a
 * card lands (R29). */

export type TotalsCard = { value_cents: number; probability: number };
export type Totals = { count: number; value_cents: number; expected_cents: number };

/** Value times probability, in whole cents, rounding halves up. */
export function expectedCents(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

export function columnTotals(cards: readonly TotalsCard[]): Totals {
  let value = 0;
  let expected = 0;
  for (const card of cards) {
    value += card.value_cents;
    expected += expectedCents(card.value_cents, card.probability);
  }
  return { count: cards.length, value_cents: value, expected_cents: expected };
}

export function openTotals(
  columns: readonly { open: boolean; cards: readonly TotalsCard[] }[],
): Totals {
  return columnTotals(columns.filter((c) => c.open).flatMap((c) => c.cards));
}
