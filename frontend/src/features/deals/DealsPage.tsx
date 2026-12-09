import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDeals } from "../../api/hooks";
import type { Deal } from "../../api/types";
import { DataTable } from "../../components/DataTable";
import { PageHead } from "../../components/PageHead";
import { ErrorState, Loading } from "../../components/States";
import { useDeleteFlow } from "../../components/useDeleteFlow";
import { STAGES } from "../../lib/stages";
import { dealColumns } from "./columns";
import { DealForm } from "./DealForm";

export function DealsPage() {
  const deals = useDeals();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const del = useDeleteFlow("deals");
  // Default order follows the board: stage, then place in the column.
  const ordered = useMemo(
    () =>
      [...(deals.data ?? [])].sort(
        (a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || a.position - b.position || a.id - b.id,
      ),
    [deals.data],
  );

  return (
    <>
      <PageHead
        title="Deals"
        actions={
          <button className="btn btn-primary" onClick={() => setEditing("new")}>
            <Plus size={16} /> Add deal
          </button>
        }
      />
      {deals.isPending ? (
        <Loading />
      ) : deals.isError ? (
        <ErrorState error={deals.error} />
      ) : (
        <DataTable
          data={ordered}
          columns={dealColumns}
          getRowId={(d) => String(d.id)}
          rowLabel={(d) => d.name}
          noun={["deal", "deals"]}
          onRowClick={(d) => navigate(`/deals/${d.id}`)}
          onEdit={(d) => setEditing(d)}
          onDelete={(d) => del.ask(d.id, d.name)}
        />
      )}
      {editing && <DealForm deal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {del.dialog}
    </>
  );
}
