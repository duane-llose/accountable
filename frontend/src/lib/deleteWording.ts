/** The delete dialog's sentences, from the delete-impact counts (R15).
 * A sentence whose count is zero is left out. */
import type { DeleteImpact } from '../api/types';
import { count } from './format';

export type RecordKind = 'organization' | 'contact' | 'deal' | 'activity';

function n(value: number, singular: string, plural: string): string {
  return `${count(value)} ${value === 1 ? singular : plural}`;
}

export function deleteSentences(kind: RecordKind, impact?: DeleteImpact | null): string[] {
  const { contacts = 0, deals = 0, activities = 0 } = impact ?? {};
  const sentences: string[] = [];
  switch (kind) {
    case 'organization':
      if (contacts > 0) {
        sentences.push(`Its ${n(contacts, 'contact', 'contacts')} will be kept, with no organization.`);
      }
      if (deals > 0) {
        const linked =
          activities > 0
            ? `, with ${n(activities, 'activity', 'activities')} linked only to ${deals === 1 ? 'it' : 'them'}`
            : '';
        sentences.push(`Its ${n(deals, 'deal', 'deals')} will be deleted${linked}.`);
      }
      break;
    case 'contact':
      if (deals > 0) {
        sentences.push(`Their ${n(deals, 'deal', 'deals')} will be kept, with no main contact.`);
      }
      if (activities > 0) {
        sentences.push(`${n(activities, 'activity', 'activities')} linked only to them will be deleted.`);
      }
      break;
    case 'deal':
      if (activities > 0) {
        sentences.push(
          `${n(activities, 'activity', 'activities')} linked only to this deal will be deleted. Activities also linked to a contact are kept.`,
        );
      }
      break;
    case 'activity':
      sentences.push('This activity will be deleted.');
      break;
  }
  return sentences;
}

export function deleteTitle(name: string): string {
  return `Delete ${name}?`;
}
