import { Link } from "react-router-dom";
import { ApiError } from "../api/client";

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="empty" role="status" aria-live="polite">
      {label}…
    </div>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  if (error instanceof ApiError && error.status === 404) return <NotFound what="record" />;
  return (
    <div className="panel empty" role="alert">
      {error instanceof Error ? error.message : "Something went wrong."}
    </div>
  );
}

export function NotFound({ what }: { what: string }) {
  return (
    <div className="panel empty">
      <h2>This {what} doesn't exist</h2>
      <p>It may have been deleted.</p>
      <Link className="btn btn-secondary" to="/">
        Go to the dashboard
      </Link>
    </div>
  );
}
