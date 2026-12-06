/** The value of a design token, for chart libraries that need a color
 * string rather than `var(--name)`. */
export function cssVar(name: string, fallback = '#000000'): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}
