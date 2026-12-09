/** Option loaders for the EntityPicker, one per kind of record. */
import { useContactOptions, useDealOptions, useOrganizationOptions } from '../api/hooks';
import type { PickerOption } from '../components/EntityPicker';

export function useOrganizationPicker(q: string, open: boolean) {
  const query = useOrganizationOptions(q, open);
  return { data: query.data as PickerOption[] | undefined, isFetching: query.isFetching };
}

/** Contacts at the organization, plus contacts with no organization (concern 10). */
export function makeContactPicker(organizationId: number | null | undefined) {
  return function useContactPicker(q: string, open: boolean) {
    const query = useContactOptions(q, organizationId, open);
    return {
      data: query.data?.map((c) => ({
        id: c.id,
        name: c.name,
        detail: c.organization?.name ?? 'No organization',
      })),
      isFetching: query.isFetching,
    };
  };
}

export function useDealPicker(q: string, open: boolean) {
  const query = useDealOptions(q, open);
  return {
    data: query.data?.map((d) => ({ id: d.id, name: d.name, detail: d.organization.name })),
    isFetching: query.isFetching,
  };
}
