import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function PageHead({ title, back, actions }: { title: ReactNode; back?: { to: string; label: string }; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        {back && (
          <Link className="crumb" to={back.to}>
            <ChevronLeft size={14} aria-hidden /> {back.label}
          </Link>
        )}
        <h1>{title}</h1>
      </div>
      {actions && <div style={{ display: "flex", gap: 8 }}>{actions}</div>}
    </div>
  );
}
