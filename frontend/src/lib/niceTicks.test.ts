import { describe, expect, it } from 'vitest';
import { niceTicks } from './niceTicks';

describe('niceTicks', () => {
  it('uses round steps from zero to just above the highest value', () => {
    expect(niceTicks(218_000)).toEqual([0, 100_000, 200_000, 300_000]);
    expect(niceTicks(309_000)).toEqual([0, 100_000, 200_000, 300_000, 400_000]);
    expect(niceTicks(96_400)).toEqual([0, 25_000, 50_000, 75_000, 100_000]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(niceTicks(200_000)).toEqual([0, 50_000, 100_000, 150_000, 200_000]);
  });

  it('copes with an empty chart', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});
