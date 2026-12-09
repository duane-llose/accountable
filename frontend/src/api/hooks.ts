/** Query hooks and mutations. Every mutation refreshes what it affects
 * through the invalidation map in `keys.ts`, and every failed mutation shows
 * a message and refetches, so the screen never keeps a change the server
 * refused. */
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError, api } from './client';
import { STAGE_LABEL } from '../lib/stages';
import { invalidates, keys, type RecordKind } from './keys';
import type {
  Activity,
  ActivityCreate,
  ActivityUpdate,
  Contact,
  ContactCreate,
  ContactOption,
  ContactRow,
  ContactUpdate,
  Dashboard,
  Deal,
  DealCreate,
  DealOption,
  DealUpdate,
  DeleteImpact,
  FollowUps,
  Meta,
  Organization,
  OrganizationCreate,
  OrganizationRow,
  OrganizationUpdate,
  Page,
  Pipeline,
  Ref,
  TimelinePage,
} from './types';

export function useMeta() {
  return useQuery({
    queryKey: keys.meta,
    queryFn: ({ signal }) => api.get<Meta>('/meta', undefined, signal),
    staleTime: Infinity,
  });
}

export type ListParams = {
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
  status?: string;
  state?: string;
};

function useList<T>(kind: RecordKind, params: ListParams) {
  return useQuery({
    queryKey: keys.list(kind, params),
    queryFn: ({ signal }) => api.get<Page<T>>(`/${kind}`, params, signal),
    placeholderData: keepPreviousData,
  });
}

export const useOrganizations = (params: ListParams) =>
  useList<OrganizationRow>('organizations', params);
export const useContacts = (params: ListParams) => useList<ContactRow>('contacts', params);
export const useDeals = (params: ListParams) => useList<Deal>('deals', params);

function useDetail<T>(kind: RecordKind, id: number) {
  return useQuery({
    queryKey: keys.detail(kind, id),
    queryFn: ({ signal }) => api.get<T>(`/${kind}/${id}`, undefined, signal),
    enabled: Number.isFinite(id),
  });
}

export const useOrganization = (id: number) => useDetail<Organization>('organizations', id);
export const useContact = (id: number) => useDetail<Contact>('contacts', id);
export const useDeal = (id: number) => useDetail<Deal>('deals', id);

export function useDeleteImpact(kind: RecordKind, id: number | null) {
  return useQuery({
    queryKey: keys.impact(kind, id ?? -1),
    queryFn: ({ signal }) =>
      api.get<DeleteImpact>(`/${kind}/${id}/delete-impact`, undefined, signal),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useTimeline(kind: RecordKind, id: number) {
  return useInfiniteQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: ({ pageParam, signal }) =>
      api.get<TimelinePage>(`/${kind}/${id}/timeline`, { before: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: Number.isFinite(id),
  });
}

export function usePipeline() {
  return useQuery({
    queryKey: keys.pipeline,
    queryFn: ({ signal }) => api.get<Pipeline>('/pipeline', undefined, signal),
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: keys.dashboard,
    queryFn: ({ signal }) => api.get<Dashboard>('/dashboard', undefined, signal),
  });
}

export function useFollowUps() {
  return useQuery({
    queryKey: keys.followUps,
    queryFn: ({ signal }) => api.get<FollowUps>('/follow-ups', undefined, signal),
  });
}

export function useOrganizationOptions(q: string, enabled = true) {
  return useQuery({
    queryKey: keys.options('organizations', { q }),
    queryFn: ({ signal }) => api.get<Ref[]>('/search-options/organizations', { q }, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useContactOptions(
  q: string,
  organizationId: number | null | undefined,
  enabled = true,
) {
  const params = { q, organization_id: organizationId ?? undefined };
  return useQuery({
    queryKey: keys.options('contacts', params),
    queryFn: ({ signal }) => api.get<ContactOption[]>('/search-options/contacts', params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useDealOptions(q: string, enabled = true) {
  return useQuery({
    queryKey: keys.options('deals', { q }),
    queryFn: ({ signal }) => api.get<DealOption[]>('/search-options/deals', { q }, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

// Mutations

type Change = keyof typeof invalidates;

/** Refreshes what a change affects. Delete-impact counts are left alone
 * (they load fresh each time the dialog opens), and so is anything about a
 * record that was just deleted, which would only answer "not found". */
export function refresh(
  queryClient: QueryClient,
  change: Change,
  deleted?: { kind: RecordKind; id: number },
) {
  return Promise.all(
    invalidates[change].map((queryKey) =>
      queryClient.invalidateQueries({
        queryKey: [...queryKey],
        predicate: (query) => {
          const key = query.queryKey;
          if (key[1] === 'impact') return false;
          if (deleted) {
            if (key[0] === deleted.kind && key[2] === deleted.id) return false;
            if (key[0] === 'timeline' && key[1] === deleted.kind && key[2] === deleted.id)
              return false;
          }
          return true;
        },
      }),
    ),
  );
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.isNetwork) return error.message;
    if (error.status === 422) return `${fallback} Check the fields marked below.`;
    if (error.status === 404) return error.message;
  }
  return fallback;
}

function useChange<Vars, Result>(
  change: Change,
  run: (vars: Vars) => Promise<Result>,
  options: {
    success?: string | ((result: Result, vars: Vars) => string);
    failure: string;
    quietFieldErrors?: boolean;
  },
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (result, vars) => {
      if (options.success) {
        toast.success(
          typeof options.success === 'string' ? options.success : options.success(result, vars),
        );
      }
    },
    onError: (error) => {
      toast.error(errorMessage(error, options.failure));
    },
    onSettled: () => refresh(queryClient, change),
  });
}

export function useSaveOrganization() {
  return useChange(
    'organization',
    ({ id, data }: { id?: number; data: OrganizationCreate | OrganizationUpdate }) =>
      id
        ? api.patch<Organization>(`/organizations/${id}`, data)
        : api.post<Organization>('/organizations', data),
    { success: 'Organization saved', failure: "Couldn't save the organization." },
  );
}

export function useSaveContact() {
  return useChange(
    'contact',
    ({ id, data }: { id?: number; data: ContactCreate | ContactUpdate }) =>
      id ? api.patch<Contact>(`/contacts/${id}`, data) : api.post<Contact>('/contacts', data),
    { success: 'Contact saved', failure: "Couldn't save the contact." },
  );
}

export function useSaveDeal() {
  return useChange(
    'deal',
    ({ id, data }: { id?: number; data: DealCreate | DealUpdate }) =>
      id ? api.patch<Deal>(`/deals/${id}`, data) : api.post<Deal>('/deals', data),
    { success: 'Deal saved', failure: "Couldn't save the deal." },
  );
}

const singular = { organizations: 'Organization', contacts: 'Contact', deals: 'Deal' } as const;
const changeOf = { organizations: 'organization', contacts: 'contact', deals: 'deal' } as const;

export function useDeleteRecord(kind: RecordKind) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/${kind}/${id}`),
    onSuccess: (_result, id) => {
      toast.success(`${singular[kind]} deleted`);
      return refresh(queryClient, changeOf[kind], { kind, id });
    },
    onError: (error) => {
      toast.error(errorMessage(error, `Couldn't delete the ${singular[kind].toLowerCase()}.`));
      return refresh(queryClient, changeOf[kind]);
    },
  });
}

export function useSaveActivity() {
  return useChange(
    'activity',
    ({ id, data }: { id?: number; data: ActivityCreate | ActivityUpdate }) =>
      id ? api.patch<Activity>(`/activities/${id}`, data) : api.post<Activity>('/activities', data),
    {
      success: (_r, vars) => (vars.id ? 'Activity saved' : 'Activity logged'),
      failure: "Couldn't save the activity.",
    },
  );
}

export function useDeleteActivity() {
  return useChange('activity', (id: number) => api.delete(`/activities/${id}`), {
    success: 'Activity deleted',
    failure: "Couldn't delete the activity.",
  });
}

export function useToggleFollowUp() {
  return useChange(
    'activity',
    ({ id, done }: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${id}`, { follow_up_done: done }),
    {
      success: (_r, vars) => (vars.done ? 'Follow-up done' : 'Follow-up reopened'),
      failure: "Couldn't update the follow-up.",
    },
  );
}

export function useChangeStage() {
  return useChange(
    'deal',
    ({ id, stage }: { id: number; stage: Deal['stage'] }) =>
      api.post<Deal>(`/deals/${id}/move`, { stage }),
    {
      success: (_r, vars) => `Moved to ${STAGE_LABEL[vars.stage]}`,
      failure: "Couldn't change the stage.",
    },
  );
}
