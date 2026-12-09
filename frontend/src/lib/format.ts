import { differenceInCalendarDays, format, parseISO } from "date-fns";

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Whole US cents -> "$48,200" (rounded to the dollar, half up). */
export function money(cents: number): string {
  const dollars = Math.round(Math.abs(cents) / 100 + Number.EPSILON);
  return `${cents < 0 ? "-" : ""}$${whole.format(dollars)}`;
}

function trim(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.?0+$/, "");
}

/** Short form for large dashboard figures: $1.2M, $1.18M, $48.2K, $820. */
export function compactMoney(cents: number): string {
  const dollars = Math.abs(cents) / 100;
  const sign = cents < 0 ? "-" : "";
  if (dollars >= 1_000_000) return `${sign}$${trim(dollars / 1_000_000, 2)}M`;
  if (dollars >= 1_000) return `${sign}$${trim(dollars / 1_000, 1)}K`;
  return `${sign}$${whole.format(Math.round(dollars))}`;
}

/** "48,200.50" or "48200" typed in a form -> cents. Returns null if it isn't a number. */
export function parseDollars(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, "");
  if (clean === "" || !/^-?\d*(\.\d{0,2})?$/.test(clean) || clean === "." || clean === "-") return null;
  return Math.round(Number(clean) * 100);
}

/** Cents -> text for a form field: "48200" or "48200.5". */
export function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function percent(n: number): string {
  return `${Math.round(n)}%`;
}

export function rate(r: number | null): string {
  return r === null ? "–" : `${Math.round(r * 100)}%`;
}

/** "2026-12-06" -> "Dec 6, 2026" */
export function longDate(iso: string): string {
  return format(parseISO(iso), "MMM d, yyyy");
}

/** "2026-12-06" -> "Dec 6" (adds the year when it isn't this year) */
export function shortDate(iso: string, now: Date = new Date()): string {
  const d = parseISO(iso);
  return d.getFullYear() === now.getFullYear() ? format(d, "MMM d") : format(d, "MMM d, yyyy");
}

/** "2026-12-06T14:03:00" -> "Dec 6, 2026, 2:03 PM" */
export function dateTime(iso: string): string {
  return format(parseISO(iso), "MMM d, yyyy, h:mm a");
}

export function weekdayLong(now: Date = new Date()): string {
  return format(now, "EEEE d MMMM yyyy");
}

/** Relative time for timelines: "just now", "2 hours ago", "Yesterday", "3 days ago", or a date. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = parseISO(iso);
  const minutes = Math.round((now.getTime() - then.getTime()) / 60000);
  const days = differenceInCalendarDays(now, then);
  if (minutes < 0) {
    const ahead = -differenceInCalendarDays(now, then);
    if (ahead === 0) return "Later today";
    if (ahead === 1) return "Tomorrow";
    return `In ${ahead} days`;
  }
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  if (days === 0) {
    const hours = Math.floor(minutes / 60);
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return shortDate(iso.slice(0, 10), now);
}

/** Follow-up date relative to today: "4 days overdue", "Today", "Tomorrow", "Tue". */
export function dueText(iso: string, today: string): string {
  const days = differenceInCalendarDays(parseISO(iso), parseISO(today));
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} overdue`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 7) return format(parseISO(iso), "EEE");
  return `In ${days} days`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Local date-time for <input type="datetime-local">: "2026-12-06T14:03" */
export function toLocalInput(d: Date = new Date()): string {
  return format(d, "yyyy-MM-dd'T'HH:mm");
}
