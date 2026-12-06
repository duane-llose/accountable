import type { Meta } from '../api/types';

export const META: Meta = {
  version: '0.1.0',
  stages: [
    { key: 'new', label: 'New', probability: 10, open: true },
    { key: 'qualified', label: 'Qualified', probability: 25, open: true },
    { key: 'proposal', label: 'Proposal', probability: 50, open: true },
    { key: 'negotiation', label: 'Negotiation', probability: 75, open: true },
    { key: 'won', label: 'Won', probability: 100, open: false },
    { key: 'lost', label: 'Lost', probability: 0, open: false },
  ],
  statuses: [
    { key: 'lead', label: 'Lead' },
    { key: 'qualified', label: 'Qualified' },
    { key: 'customer', label: 'Customer' },
  ],
  activity_types: [
    { key: 'note', label: 'Note' },
    { key: 'call', label: 'Call' },
    { key: 'email', label: 'Email' },
  ],
  industries: ['Logistics', 'Retail'],
};
