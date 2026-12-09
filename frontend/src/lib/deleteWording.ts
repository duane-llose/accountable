/** The delete dialog's sentences, from the delete-impact counts (R15).
 * A sentence whose count is zero is left out. */
import type { DeleteImpact } from '../api/types';
import { count } from './format';

export type RecordKind = 'organization' | 'contact' | 'deal' | 'activity';

function n(value: number, singular: string, plural: string): string {
  return `${count(value)} ${value === 1 ? singular : plural}`;
}

type Counts = { contacts: number; deals: number; activities: number };

function organizationSentences({ contacts, deals, activities }: Counts): string[] {
  const sentences: string[] = [];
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
  return sentences;
}

function contactSentences({ deals, activities }: Counts): string[] {
  const sentences: string[] = [];
  if (deals > 0) {
    sentences.push(`Their ${n(deals, 'deal', 'deals')} will be kept, with no main contact.`);
  }
  if (activities > 0) {
    sentences.push(
      `${n(activities, 'activity', 'activities')} linked only to them will be deleted.`,
    );
  }
  return sentences;
}

function dealSentences({ activities }: Counts): string[] {
  if (activities === 0) return [];
  return [
    `${n(activities, 'activity', 'activities')} linked only to this deal will be deleted. Activities also linked to a contact are kept.`,
  ];
}

const SENTENCES: Record<RecordKind, (counts: Counts) => string[]> = {
  organization: organizationSentences,
  contact: contactSentences,
  deal: dealSentences,
  activity: () => ['This activity will be deleted.'],
};

export function deleteSentences(kind: RecordKind, impact?: DeleteImpact | null): string[] {
  const { contacts = 0, deals = 0, activities = 0 } = impact ?? {};
  return SENTENCES[kind]({ contacts, deals, activities });
}

export function deleteTitle(name: string): string {
  return `Delete ${name}?`;
}
