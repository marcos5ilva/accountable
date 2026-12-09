// TanStack Query hooks for every resource. Any change refreshes every query (R-DASH-8).
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  ActivityInput,
  Contact,
  ContactInput,
  Dashboard,
  Deal,
  DealInput,
  Organization,
  OrganizationInput,
  TimelineEntry,
} from "./types";

export const keys = {
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organizations", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contacts", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deals", id] as const,
  timeline: (kind: "contact" | "deal", id: number) => ["timeline", kind, id] as const,
  dashboard: ["dashboard"] as const,
};

export function refreshAll(qc: QueryClient) {
  return qc.invalidateQueries();
}

export const useOrganizations = () =>
  useQuery({ queryKey: keys.organizations, queryFn: () => api<Organization[]>("/organizations") });
export const useOrganization = (id: number) =>
  useQuery({ queryKey: keys.organization(id), queryFn: () => api<Organization>(`/organizations/${id}`) });
export const useContacts = () => useQuery({ queryKey: keys.contacts, queryFn: () => api<Contact[]>("/contacts") });
export const useContact = (id: number) =>
  useQuery({ queryKey: keys.contact(id), queryFn: () => api<Contact>(`/contacts/${id}`) });
export const useDeals = () => useQuery({ queryKey: keys.deals, queryFn: () => api<Deal[]>("/deals") });
export const useDeal = (id: number) => useQuery({ queryKey: keys.deal(id), queryFn: () => api<Deal>(`/deals/${id}`) });
export const useTimeline = (kind: "contact" | "deal", id: number) =>
  useQuery({ queryKey: keys.timeline(kind, id), queryFn: () => api<TimelineEntry[]>(`/${kind}s/${id}/timeline`) });
export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>("/dashboard"), refetchOnMount: "always" });

function useSave<TBody, TResult>(fn: (body: TBody) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => refreshAll(qc) });
}

export const useSaveOrganization = (id?: number) =>
  useSave((body: OrganizationInput) =>
    id ? api<Organization>(`/organizations/${id}`, { method: "PATCH", body }) : api<Organization>("/organizations", { method: "POST", body }),
  );
export const useSaveContact = (id?: number) =>
  useSave((body: ContactInput) =>
    id ? api<Contact>(`/contacts/${id}`, { method: "PATCH", body }) : api<Contact>("/contacts", { method: "POST", body }),
  );
export const useSaveDeal = (id?: number) =>
  useSave((body: DealInput) =>
    id ? api<Deal>(`/deals/${id}`, { method: "PATCH", body }) : api<Deal>("/deals", { method: "POST", body }),
  );
export const useSaveActivity = (id?: number) =>
  useSave((body: ActivityInput) =>
    id ? api<TimelineEntry>(`/activities/${id}`, { method: "PATCH", body }) : api<TimelineEntry>("/activities", { method: "POST", body }),
  );

export type RecordKind = "organizations" | "contacts" | "deals" | "activities";

export function useDelete(kind: RecordKind) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/${kind}/${id}`, { method: "DELETE" }),
    onSuccess: (_d, id) => {
      if (kind !== "activities") qc.removeQueries({ queryKey: [kind, id] });
      return refreshAll(qc);
    },
  });
}

export function useMarkDone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api<TimelineEntry>(`/activities/${id}`, { method: "PATCH", body: { done } }),
    // Tick the box straight away; put it back if the save fails.
    onMutate: async ({ id, done }) => {
      await qc.cancelQueries({ queryKey: ["timeline"] });
      const previous = qc.getQueriesData<TimelineEntry[]>({ queryKey: ["timeline"] });
      qc.setQueriesData<TimelineEntry[]>({ queryKey: ["timeline"] }, (list) =>
        list?.map((e) => (e.kind === "activity" && e.id === id ? { ...e, done } : e)),
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: () => refreshAll(qc),
  });
}

export function fetchDeleteImpact(kind: Exclude<RecordKind, "activities">, id: number) {
  return api<Record<string, number>>(`/${kind}/${id}/delete-impact`);
}
