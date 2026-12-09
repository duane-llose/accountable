import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatMonth,
  formatMonthDay,
  formatShortDate,
  fromLocalInput,
  initials,
  money,
  moneyShort,
  parseDate,
  percent,
  plural,
  toLocalInput,
  todayIso,
} from './format';

describe('money', () => {
  it('formats whole dollars with the dollar sign', () => {
    expect(money(1_250_000)).toBe('$12,500');
    expect(money(0)).toBe('$0');
  });

  it('rounds cents to the nearest dollar, halves up', () => {
    expect(money(308_625)).toBe('$3,086');
    expect(money(308_650)).toBe('$3,087');
  });
});

describe('moneyShort', () => {
  it('abbreviates thousands and millions', () => {
    expect(moneyShort(95_000)).toBe('$950');
    expect(moneyShort(1_250_000)).toBe('$12.5k');
    expect(moneyShort(61_200_000)).toBe('$612k');
    expect(moneyShort(66_530_000)).toBe('$665.3k');
    expect(moneyShort(120_000_000)).toBe('$1.2M');
    expect(moneyShort(193_050_000)).toBe('$1.93M');
  });

  it('moves to millions rather than showing $1000k', () => {
    expect(moneyShort(99_996_000)).toBe('$1M');
  });
});

describe('dates', () => {
  it('reads a date-only value as a local calendar date', () => {
    const d = parseDate('2026-03-01');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 2, 1]);
  });

  it('formats dates', () => {
    expect(formatDate('2026-12-05')).toBe('Dec 5, 2026');
    expect(formatShortDate('2026-12-05', new Date(2026, 11, 1))).toBe('Dec 5');
    expect(formatShortDate('2027-01-05', new Date(2026, 11, 1))).toBe('Jan 5, 2027');
    expect(formatMonthDay('2027-01-05')).toBe('Jan 5');
    expect(formatLongDate(new Date(2026, 11, 5))).toBe('Saturday, December 5, 2026');
    expect(formatMonth('2026-01')).toBe('Jan');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('gives today in local time', () => {
    expect(todayIso(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05');
  });

  it('shows times in local time, relative to today', () => {
    const now = new Date(2026, 11, 5, 15, 0);
    expect(formatDateTime(new Date(2026, 11, 5, 10, 42).toISOString(), now)).toBe(
      'Today, 10:42 AM',
    );
    expect(formatDateTime(new Date(2026, 11, 4, 16, 30).toISOString(), now)).toBe(
      'Yesterday, 4:30 PM',
    );
    expect(formatDateTime(new Date(2026, 11, 2, 15, 45).toISOString(), now)).toBe('Dec 2, 3:45 PM');
  });

  it('round-trips a local date and time input', () => {
    const iso = new Date(2026, 11, 5, 9, 15).toISOString();
    expect(toLocalInput(iso)).toBe('2026-12-05T09:15');
    expect(fromLocalInput('2026-12-05T09:15')).toBe(iso);
  });
});

describe('numbers and words', () => {
  it('formats percentages', () => {
    expect(percent(76.6)).toBe('77%');
    expect(percent(0)).toBe('0%');
  });

  it('pluralizes', () => {
    expect(plural(1, 'deal')).toBe('1 deal');
    expect(plural(1200, 'deal')).toBe('1,200 deals');
    expect(plural(2, 'activity', 'activities')).toBe('2 activities');
  });

  it('makes initials', () => {
    expect(initials('Nadia Kerr')).toBe('NK');
    expect(initials('Cher')).toBe('C');
  });
});
