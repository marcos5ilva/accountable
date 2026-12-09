import { createColumnHelper } from "@tanstack/react-table";
import type { Contact } from "../../api/types";
import { StatusChip } from "../../components/Chips";
import { STATUS_LABEL } from "../../lib/stages";

const col = createColumnHelper<Contact>();
const dash = <span className="muted">–</span>;

export const contactColumns = [
  col.accessor("name", { header: "Name", cell: (c) => <span className="name">{c.getValue()}</span> }),
  col.accessor("organization_name", { header: "Organization", cell: (c) => c.getValue() ?? dash }),
  col.accessor("job_title", { header: "Job title", cell: (c) => c.getValue() ?? dash }),
  col.accessor("email", { header: "Email", cell: (c) => c.getValue() ?? dash }),
  col.accessor("phone", { header: "Phone", cell: (c) => (c.getValue() ? <span className="num">{c.getValue()}</span> : dash) }),
  col.accessor("status", {
    header: "Status",
    meta: { searchText: (r) => STATUS_LABEL[r.status] },
    cell: (c) => <StatusChip status={c.getValue()} />,
  }),
];
