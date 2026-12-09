import { plural } from "./format";

export type DeletableKind = "organizations" | "contacts" | "deals";

/** The plain sentence in the delete dialog (R-DEL-1..3). */
export function impactSentence(kind: DeletableKind, counts: Record<string, number>): string {
  if (kind === "organizations") {
    const { contacts = 0, deals = 0 } = counts;
    if (!contacts && !deals) return "No contacts or deals are linked to it.";
    return `${plural(contacts, "contact")} and ${plural(deals, "deal")} will be kept without an organization.`;
  }
  if (kind === "contacts") {
    const { activities = 0, deals = 0 } = counts;
    const parts = [
      activities ? `Their ${plural(activities, "activity", "activities")} will be deleted.` : "They have no activities.",
    ];
    if (deals) parts.push(`${plural(deals, "deal")} will be kept without a main contact.`);
    return parts.join(" ");
  }
  const { activities = 0 } = counts;
  return activities
    ? `Its ${plural(activities, "activity", "activities")} and its stage history will be deleted.`
    : "Its stage history will be deleted.";
}
