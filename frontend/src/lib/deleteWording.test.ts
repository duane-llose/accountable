import { describe, expect, it } from 'vitest';
import { deleteSentences, deleteTitle } from './deleteWording';

describe('delete wording', () => {
  it('names the record in the title', () => {
    expect(deleteTitle('Larchmont Freight')).toBe('Delete Larchmont Freight?');
  });

  it('describes an organization delete', () => {
    expect(deleteSentences('organization', { contacts: 4, deals: 3, activities: 12 })).toEqual([
      'Its 4 contacts will be kept, with no organization.',
      'Its 3 deals will be deleted, with 12 activities linked only to them.',
    ]);
  });

  it('uses the singular for one', () => {
    expect(deleteSentences('organization', { contacts: 1, deals: 1, activities: 1 })).toEqual([
      'Its 1 contact will be kept, with no organization.',
      'Its 1 deal will be deleted, with 1 activity linked only to it.',
    ]);
  });

  it('leaves out sentences with a zero count', () => {
    expect(deleteSentences('organization', { contacts: 0, deals: 2, activities: 0 })).toEqual([
      'Its 2 deals will be deleted.',
    ]);
    expect(deleteSentences('organization', { contacts: 0, deals: 0, activities: 0 })).toEqual([]);
    expect(deleteSentences('contact', { contacts: 0, deals: 0, activities: 0 })).toEqual([]);
    expect(deleteSentences('deal', { contacts: 0, deals: 0, activities: 0 })).toEqual([]);
  });

  it('describes a contact delete', () => {
    expect(deleteSentences('contact', { contacts: 0, deals: 2, activities: 9 })).toEqual([
      'Their 2 deals will be kept, with no main contact.',
      '9 activities linked only to them will be deleted.',
    ]);
    expect(deleteSentences('contact', { contacts: 0, deals: 1, activities: 1 })).toEqual([
      'Their 1 deal will be kept, with no main contact.',
      '1 activity linked only to them will be deleted.',
    ]);
  });

  it('describes a deal delete', () => {
    expect(deleteSentences('deal', { contacts: 0, deals: 0, activities: 8 })).toEqual([
      '8 activities linked only to this deal will be deleted. Activities also linked to a contact are kept.',
    ]);
  });

  it('describes an activity delete', () => {
    expect(deleteSentences('activity')).toEqual(['This activity will be deleted.']);
  });
});
