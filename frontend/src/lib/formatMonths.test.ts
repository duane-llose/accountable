import { describe, expect, it } from 'vitest';
import { formatMonthName, formatMonthYear, formatTime } from './format';

describe('month and time formatting', () => {
  it('names a month in full, with or without its year', () => {
    expect(formatMonthYear('2026-01')).toBe('January 2026');
    expect(formatMonthName(new Date(2026, 11, 5))).toBe('December');
  });

  it('shows a time of day in local time', () => {
    const local = new Date(2026, 5, 15, 10, 42);
    expect(formatTime(local.toISOString())).toBe('10:42 AM');
  });
});
