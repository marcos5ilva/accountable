import { createColumnHelper } from "@tanstack/react-table";
import type { Deal } from "../../api/types";
import { LateBadge, Money, StageChip } from "../../components/Chips";
import { longDate, percent, shortDate } from "../../lib/format";
import { STAGES, STAGE_LABEL } from "../../lib/stages";

const col = createColumnHelper<Deal>();
const dash = <span className="muted">–</span>;

export const dealColumns = [
  col.accessor("name", { header: "Name", cell: (c) => <span className="name">{c.getValue()}</span> }),
  col.accessor("organization_name", { header: "Organization", cell: (c) => c.getValue() ?? dash }),
  col.accessor("main_contact_name", { header: "Main contact", cell: (c) => c.getValue() ?? dash }),
  col.accessor((d) => STAGES.indexOf(d.stage), {
    id: "stage",
    header: "Stage",
    meta: { searchText: (d) => STAGE_LABEL[d.stage] },
    cell: (c) => <StageChip stage={c.row.original.stage} />,
  }),
  col.accessor("value", { header: "Value (USD)", meta: { numeric: true }, cell: (c) => <Money cents={c.getValue()} /> }),
  col.accessor("probability", { header: "Probability", meta: { numeric: true }, cell: (c) => <span className="num">{percent(c.getValue())}</span> }),
  col.accessor("expected_revenue", { header: "Expected (USD)", meta: { numeric: true }, cell: (c) => <Money cents={c.getValue()} /> }),
  col.accessor("close_date", {
    header: "Close date",
    meta: { noSearch: true },
    cell: (c) => {
      const d = c.row.original;
      if (!d.close_date) return dash;
      return (
        <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
          <span className={`num ${d.is_late ? "late-text" : ""}`} title={longDate(d.close_date)}>
            {shortDate(d.close_date)}
          </span>
          {d.is_late && <LateBadge />}
        </span>
      );
    },
  }),
];
