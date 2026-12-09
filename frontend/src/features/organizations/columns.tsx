import { createColumnHelper } from "@tanstack/react-table";
import type { Organization } from "../../api/types";
import { Money } from "../../components/Chips";

const col = createColumnHelper<Organization>();

export const organizationColumns = [
  col.accessor("name", { header: "Name", cell: (c) => <span className="name">{c.getValue()}</span> }),
  col.accessor("industry", { header: "Industry", cell: (c) => c.getValue() ?? <span className="muted">–</span> }),
  col.accessor("website", { header: "Website", cell: (c) => c.getValue() ?? <span className="muted">–</span> }),
  col.accessor("contact_count", { header: "Contacts", meta: { numeric: true }, cell: (c) => <span className="num">{c.getValue()}</span> }),
  col.accessor("open_deal_count", { header: "Open deals", meta: { numeric: true }, cell: (c) => <span className="num">{c.getValue()}</span> }),
  col.accessor("open_value", { header: "Open value (USD)", meta: { numeric: true }, cell: (c) => <Money cents={c.getValue()} /> }),
];
