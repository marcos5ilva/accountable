// Stage order, labels and colours (C1).
export const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"] as const;
export type OpenStage = (typeof OPEN_STAGES)[number];
export const CLOSED_STAGES: readonly Stage[] = ["won", "lost"];

export const STAGE_LABEL: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

/** Fill colour of each stage. Text on it: Midnight, except white on Negotiation and Won. */
export const STAGE_COLOR: Record<Stage, string> = {
  new: "#06D6A0",
  qualified: "#FFC145",
  proposal: "#F78C6B",
  negotiation: "#118AB2",
  won: "#073B4C",
  lost: "#8FA3AA",
};

export const STAGE_TEXT_ON_FILL: Record<Stage, string> = {
  new: "#073B4C",
  qualified: "#073B4C",
  proposal: "#073B4C",
  negotiation: "#FFFFFF",
  won: "#FFFFFF",
  lost: "#073B4C",
};

export function isOpenStage(s: Stage): s is OpenStage {
  return (OPEN_STAGES as readonly string[]).includes(s);
}

export const STATUSES = ["lead", "qualified", "customer"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = { lead: "Lead", qualified: "Qualified", customer: "Customer" };
export const STATUS_TINT: Record<Status, string> = {
  lead: "rgba(17, 138, 178, 0.14)",
  qualified: "rgba(255, 193, 69, 0.28)",
  customer: "rgba(6, 214, 160, 0.2)",
};
