import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LateBadge, StageBadge, StatusBadge } from './Badge';

const css = readFileSync(resolve(process.cwd(), 'src/styles/components.css'), 'utf8');

/** The fill and text color the stylesheet gives a badge class. */
function colors(className: string) {
  const rule = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([, selectors]) =>
    selectors.split(',').some((s) => s.trim() === `.${className}`),
  );
  if (!rule) throw new Error(`no rule for .${className}`);
  const fill = /background:\s*([^;]+);/.exec(rule[2])?.[1].trim();
  const text = /(?:^|\s)color:\s*([^;]+);/.exec(rule[2])?.[1].trim();
  return { fill, text };
}

describe('badges', () => {
  it.each([
    ['new', 'New', 'var(--sea-green)', 'var(--ink)'],
    ['qualified', 'Qualified', 'var(--marigold)', 'var(--ink)'],
    ['proposal', 'Proposal', 'var(--coral)', 'var(--ink)'],
    ['negotiation', 'Negotiation', 'var(--cerulean-text)', 'var(--white)'],
    ['won', 'Won', 'var(--ink)', 'var(--white)'],
    ['lost', 'Lost', 'var(--sea-mist)', 'var(--ink)'],
  ] as const)('stage %s says "%s" in the spec colors', (stage, word, fill, text) => {
    render(<StageBadge stage={stage} />);
    const badge = screen.getByText(word);
    expect(badge).toHaveClass(`badge-stage-${stage}`);
    expect(colors(`badge-stage-${stage}`)).toEqual({ fill, text });
  });

  it.each([
    ['lead', 'Lead', 'var(--sea-mist)', 'var(--ink)'],
    ['qualified', 'Qualified', 'var(--marigold)', 'var(--ink)'],
    ['customer', 'Customer', 'var(--sea-green)', 'var(--ink)'],
  ] as const)('status %s says "%s" in the spec colors', (status, word, fill, text) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(word)).toHaveClass(`badge-status-${status}`);
    expect(colors(`badge-status-${status}`)).toEqual({ fill, text });
  });

  it('Late says Late in white on the dark Raspberry', () => {
    render(<LateBadge />);
    expect(screen.getByText('Late')).toHaveClass('badge-late');
    expect(colors('badge-late')).toEqual({ fill: 'var(--raspberry-text)', text: 'var(--white)' });
  });

  it('the tokens hold the spec values', () => {
    const tokens = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    for (const [name, value] of [
      ['sea-green', '#06d6a0'],
      ['marigold', '#ffc145'],
      ['coral', '#f78c6b'],
      ['cerulean-text', '#0e6f8f'],
      ['raspberry-text', '#c42752'],
      ['sea-mist', '#cdd8db'],
      ['ink', '#073b4c'],
    ]) {
      expect(tokens).toContain(`--${name}: ${value};`);
    }
  });
});
