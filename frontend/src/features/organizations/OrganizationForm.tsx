import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useSaveOrganization } from "../../api/hooks";
import type { Organization } from "../../api/types";
import { useToast } from "../../app/toast";
import { Field } from "../../components/Field";
import { SidePanel } from "../../components/SidePanel";
import { applyServerErrors, blankToNull } from "../../lib/forms";

export const INDUSTRIES = ["Finance", "Healthcare", "Hospitality", "Logistics", "Manufacturing", "Retail", "Software"];

const schema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "website", "industry", "notes"] as const;

export function OrganizationForm({
  organization,
  onClose,
  onSaved,
}: {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (o: Organization) => void;
}) {
  const save = useSaveOrganization(organization?.id);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        name: v.name.trim(),
        website: blankToNull(v.website),
        industry: blankToNull(v.industry),
        notes: blankToNull(v.notes),
      });
      toast("Organization saved");
      onSaved?.(saved);
      onClose();
    } catch (e) {
      const left = applyServerErrors(e, setError, FIELDS);
      if (left) toast(left, "error");
    }
  });

  return (
    <SidePanel
      open
      title={organization ? "Edit organization" : "Add organization"}
      dirty={isDirty}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="organization-form" className="btn btn-primary" disabled={isSubmitting}>
            Save
          </button>
        </>
      }
    >
      <form id="organization-form" className="form-grid" onSubmit={onSubmit} noValidate>
        <Field label="Name" error={errors.name?.message}>
          <input className="input" autoFocus {...register("name")} />
        </Field>
        <Field label="Website" error={errors.website?.message}>
          <input className="input" placeholder="company.com" {...register("website")} />
        </Field>
        <Field label="Industry" error={errors.industry?.message}>
          <input className="input" list="industries" {...register("industry")} />
        </Field>
        <datalist id="industries">
          {INDUSTRIES.map((i) => (
            <option key={i} value={i} />
          ))}
        </datalist>
        <Field label="Notes" error={errors.notes?.message}>
          <textarea className="textarea" {...register("notes")} />
        </Field>
      </form>
    </SidePanel>
  );
}
