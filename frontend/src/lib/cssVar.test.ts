import { afterEach, describe, expect, it, vi } from 'vitest';
import { cssVar } from './cssVar';

afterEach(() => document.documentElement.style.removeProperty('--test-color'));

describe('cssVar', () => {
  it("reads a token's value from the document", () => {
    document.documentElement.style.setProperty('--test-color', ' #123456 ');
    expect(cssVar('--test-color')).toBe('#123456');
  });

  it('falls back when the token is not set', () => {
    expect(cssVar('--test-color', '#abcdef')).toBe('#abcdef');
    expect(cssVar('--test-color')).toBe('#000000');
  });

  it('falls back where there is no document, as outside a browser', () => {
    vi.stubGlobal('document', undefined);
    try {
      expect(cssVar('--test-color', '#abcdef')).toBe('#abcdef');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
