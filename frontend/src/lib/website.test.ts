import { describe, expect, it } from 'vitest';
import { websiteHref, websiteLabel } from './website';

describe('website', () => {
  it('links a bare domain over https', () => {
    expect(websiteHref('acme.example')).toBe('https://acme.example');
  });

  it('keeps a link that already has its scheme', () => {
    expect(websiteHref('http://acme.example/')).toBe('http://acme.example/');
    expect(websiteHref('HTTPS://acme.example')).toBe('HTTPS://acme.example');
  });

  it('labels a website without its scheme or trailing slash', () => {
    expect(websiteLabel('https://acme.example/')).toBe('acme.example');
    expect(websiteLabel('acme.example/pricing')).toBe('acme.example/pricing');
  });
});
