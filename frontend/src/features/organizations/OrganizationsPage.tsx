import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOrganizations } from "../../api/hooks";
import type { Organization } from "../../api/types";
import { DataTable } from "../../components/DataTable";
import { PageHead } from "../../components/PageHead";
import { ErrorState, Loading } from "../../components/States";
import { useDeleteFlow } from "../../components/useDeleteFlow";
import { organizationColumns } from "./columns";
import { OrganizationForm } from "./OrganizationForm";

export function OrganizationsPage() {
  const orgs = useOrganizations();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Organization | "new" | null>(null);
  const del = useDeleteFlow("organizations");

  return (
    <>
      <PageHead
        title="Organizations"
        actions={
          <button className="btn btn-primary" onClick={() => setEditing("new")}>
            <Plus size={16} /> Add organization
          </button>
        }
      />
      {orgs.isPending ? (
        <Loading />
      ) : orgs.isError ? (
        <ErrorState error={orgs.error} />
      ) : (
        <DataTable
          data={orgs.data}
          columns={organizationColumns}
          getRowId={(o) => String(o.id)}
          rowLabel={(o) => o.name}
          noun={["organization", "organizations"]}
          onRowClick={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={(o) => setEditing(o)}
          onDelete={(o) => del.ask(o.id, o.name)}
        />
      )}
      {editing && <OrganizationForm organization={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {del.dialog}
    </>
  );
}
