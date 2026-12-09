import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "../api/client";

/** Show the server's 422 field messages under the right fields. Returns the message left over, if any. */
export function applyServerErrors<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null {
  if (!(err instanceof ApiError)) return "Something went wrong. Please try again.";
  let unmatched: string | null = null;
  const entries = Object.entries(err.errors);
  for (const [field, message] of entries) {
    if (fields.includes(field)) setError(field as Path<T>, { type: "server", message });
    else unmatched = message;
  }
  if (!entries.length) unmatched = err.message;
  return unmatched;
}

export const blankToNull = (s: string | undefined | null) => (s && s.trim() ? s.trim() : null);
export const idOrNull = (s: string | undefined | null) => (s ? Number(s) : null);
