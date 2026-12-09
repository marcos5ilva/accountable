import type { Stage, Status } from "../lib/stages";

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
  cleared_deals?: number;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  main_contact_id: number | null;
  main_contact_name: string | null;
  stage: Stage;
  value: number; // cents
  probability: number;
  close_date: string | null;
  position: number;
  expected_revenue: number;
  is_late: boolean;
  created_at: string;
  updated_at: string;
}

export type ActivityType = "note" | "call" | "email";

export interface TimelineEntry {
  kind: "activity" | "stage_change";
  id: number;
  type: ActivityType | "stage_change";
  description: string;
  at: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  organization_name: string | null;
  from_stage: Stage | null;
  to_stage: Stage | null;
}

export interface Dashboard {
  today: string;
  window_start: string;
  kpis: {
    won_this_month: { value: number; count: number };
    won_12_months: { value: number; count: number };
    open_pipeline: { value: number; count: number; late: number };
    expected_revenue: number;
    win_rate: { rate: number | null; won: number; lost: number };
    overdue_follow_ups: number;
  };
  monthly: { month: string; won_value: number; won_count: number; lost_value: number; lost_count: number }[];
  funnel: { steps: { stage: Stage; value: number; count: number }[]; lost: { value: number; count: number } };
  stages: { stage: Stage; value: number; expected: number; count: number }[];
  follow_ups: { overdue: TimelineEntry[]; upcoming: TimelineEntry[] };
  recent: TimelineEntry[];
}

export interface OrganizationInput {
  name?: string;
  website?: string | null;
  industry?: string | null;
  notes?: string | null;
}

export interface ContactInput {
  name?: string;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  organization_id?: number | null;
  status?: Status;
}

export interface DealInput {
  name?: string;
  organization_id?: number | null;
  main_contact_id?: number | null;
  stage?: Stage;
  value?: number;
  probability?: number;
  close_date?: string | null;
}

export interface ActivityInput {
  type?: ActivityType;
  contact_id?: number | null;
  deal_id?: number | null;
  description?: string;
  occurred_at?: string;
  follow_up_date?: string | null;
  done?: boolean;
}
