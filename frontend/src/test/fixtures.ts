import type { Contact, Deal, Organization } from "../api/types";

export const org = (id: number, name: string): Organization => ({
  id, name, website: null, industry: null, notes: null, contact_count: 0, open_deal_count: 0, open_value: 0,
  created_at: "", updated_at: "",
});

export const contact = (id: number, name: string, organization_id: number | null, status: Contact["status"] = "lead"): Contact => ({
  id, name, email: null, phone: null, job_title: null, organization_id, organization_name: null, status, created_at: "", updated_at: "",
});

export const deal = (p: Partial<Deal> & { id: number }): Deal => ({
  name: `Deal ${p.id}`, organization_id: null, organization_name: null, main_contact_id: null, main_contact_name: null,
  stage: "new", value: 100_000, probability: 10, close_date: null, position: p.id * 1024, expected_revenue: 10_000,
  is_late: false, created_at: "", updated_at: "", ...p,
});
