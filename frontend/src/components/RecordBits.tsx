import type { ReactNode } from "react";

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="fact">
      <span className="k">{label}</span>
      <span className="v">{children ?? <span className="muted">–</span>}</span>
    </div>
  );
}

export function useRecordId(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : -1;
}
