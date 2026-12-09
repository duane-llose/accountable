/** Records and a router for the page tests. */
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import type { Contact, ContactRow, Deal, Organization, OrganizationRow } from '../api/types';
import { testQueryClient } from './render';

export const acme = { id: 1, name: 'Acme Freight' };
export const nadia = { id: 3, name: 'Nadia Kerr' };

export function makeDeal(fields: Partial<Deal> = {}): Deal {
  return {
    id: 7,
    name: 'Fleet tracking',
    organization: acme,
    contact: nadia,
    stage: 'proposal',
    value_cents: 1_250_000,
    probability: 50,
    expected_cents: 625_000,
    close_date: '2026-07-01',
    position: 1,
    late: false,
    created_at: '2026-05-01T10:00:00Z',
    updated_at: '2026-05-01T10:00:00Z',
    ...fields,
  };
}

export function makeOrganizationRow(fields: Partial<OrganizationRow> = {}): OrganizationRow {
  return {
    id: 1,
    name: 'Acme Freight',
    website: 'https://acme.example/',
    industry: 'Logistics',
    contact_count: 2,
    open_deal_count: 1,
    open_pipeline_cents: 1_250_000,
    ...fields,
  };
}

export function makeOrganization(fields: Partial<Organization> = {}): Organization {
  return {
    ...makeOrganizationRow(),
    notes: 'Met at the trade show.',
    created_at: '2026-05-01T10:00:00Z',
    updated_at: '2026-05-01T10:00:00Z',
    contacts: [
      {
        id: 3,
        name: 'Nadia Kerr',
        first_name: 'Nadia',
        last_name: 'Kerr',
        job_title: 'Head of Operations',
        email: 'nadia@acme.example',
        phone: null,
        status: 'customer',
      },
    ],
    deals: [makeDeal()],
    ...fields,
  };
}

export function makeContactRow(fields: Partial<ContactRow> = {}): ContactRow {
  return {
    id: 3,
    name: 'Nadia Kerr',
    first_name: 'Nadia',
    last_name: 'Kerr',
    organization: acme,
    job_title: 'Head of Operations',
    status: 'customer',
    email: 'nadia@acme.example',
    phone: '555-0100',
    ...fields,
  };
}

export function makeContact(fields: Partial<Contact> = {}): Contact {
  return {
    ...makeContactRow(),
    created_at: '2026-05-01T10:00:00Z',
    updated_at: '2026-05-01T10:00:00Z',
    deals: [makeDeal()],
    ...fields,
  };
}

export function page<T>(items: T[], total = items.length, pageNumber = 1) {
  return { items, total, page: pageNumber, page_size: 50 };
}

export const emptyTimeline = { items: [], next_cursor: null };

function Location() {
  const location = useLocation();
  return <output aria-label="Location">{location.pathname + location.search}</output>;
}

/** Renders the app's pages at `path`, with the current address shown in an
 * output labelled "Location". */
export function renderRoutes(path: string, routes: Record<string, ReactElement>) {
  const queryClient = testQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          {Object.entries(routes).map(([routePath, element]) => (
            <Route key={routePath} path={routePath} element={element} />
          ))}
          <Route path="*" element={<p>Somewhere else</p>} />
        </Routes>
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
