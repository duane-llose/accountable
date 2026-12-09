/** Formatting for money, dates, times and percentages, all with Intl. */

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Whole dollars from cents, rounding halves up, as the backend does. */
export function centsToDollars(cents: number): number {
  return Math.floor((cents + 50) / 100);
}

/** `$12,500` */
export function money(cents: number): string {
  return dollars.format(centsToDollars(cents));
}

function trimmed(value: number, decimals: number): string {
  return value.toFixed(decimals).replace(/\.?0+$/, '');
}

/** `$950`, `$12.5k`, `$612k`, `$1.2M`, `$1.93M`: for tiles, charts and column totals. */
export function moneyShort(cents: number): string {
  const amount = centsToDollars(cents);
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs < 1000) return `${sign}$${abs}`;
  if (abs < 999_950) return `${sign}$${trimmed(abs / 1000, 1)}k`;
  return `${sign}$${trimmed(abs / 1_000_000, 2)}M`;
}

/** `1,234` */
export function count(n: number): string {
  return integer.format(n);
}

/** `77%` */
export function percent(n: number): string {
  return `${Math.round(n)}%`;
}

/** Parses `YYYY-MM-DD` as a local calendar date (not UTC midnight). */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Today's date on this computer as `YYYY-MM-DD`. */
export function todayIso(now: Date = new Date()): string {
  return toIsoDate(now);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Adds days to a `YYYY-MM-DD` date. */
export function addDays(iso: string, days: number): string {
  const date = parseDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

const dateFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const shortDateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const longDateFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short' });
const monthYearFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const monthLongFmt = new Intl.DateTimeFormat('en-US', { month: 'long' });

/** `Dec 5, 2026` */
export function formatDate(iso: string): string {
  return dateFmt.format(parseDate(iso));
}

/** `Dec 5`, with the year added when it isn't this year. */
export function formatShortDate(iso: string, now: Date = new Date()): string {
  const date = parseDate(iso);
  return date.getFullYear() === now.getFullYear()
    ? shortDateFmt.format(date)
    : dateFmt.format(date);
}

/** `Dec 5`, always without the year, for tight spaces such as pipeline cards. */
export function formatMonthDay(iso: string): string {
  return shortDateFmt.format(parseDate(iso));
}

/** `Saturday, December 5, 2026` */
export function formatLongDate(date: Date): string {
  return longDateFmt.format(date);
}

/** `10:42 AM` in local time, from a UTC timestamp. */
export function formatTime(isoDateTime: string): string {
  return timeFmt.format(new Date(isoDateTime));
}

/** `Today, 10:42 AM`, `Yesterday, 4:30 PM` or `Dec 2, 3:45 PM`, in local time. */
export function formatDateTime(isoDateTime: string, now: Date = new Date()): string {
  const moment = new Date(isoDateTime);
  const day = toIsoDate(moment);
  const today = toIsoDate(now);
  const time = timeFmt.format(moment);
  if (day === today) return `Today, ${time}`;
  if (day === addDays(today, -1)) return `Yesterday, ${time}`;
  return `${formatShortDate(day, now)}, ${time}`;
}

/** `Jan` from `2026-01` */
export function formatMonth(yearMonth: string): string {
  return monthFmt.format(parseDate(`${yearMonth}-01`));
}

/** `January 2026` from `2026-01` */
export function formatMonthYear(yearMonth: string): string {
  return monthYearFmt.format(parseDate(`${yearMonth}-01`));
}

/** `December` for the given date */
export function formatMonthName(date: Date): string {
  return monthLongFmt.format(date);
}

/** A local `datetime-local` input value (`YYYY-MM-DDTHH:MM`) from a UTC timestamp. */
export function toLocalInput(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${toIsoDate(d)}T${hh}:${mm}`;
}

/** A UTC timestamp from a local `datetime-local` input value. */
export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}

/** `2 deals`, `1 deal` */
export function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count(n)} ${n === 1 ? singular : pluralForm}`;
}

/** Initials for an avatar: `Nadia Kerr` gives `NK`. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}
