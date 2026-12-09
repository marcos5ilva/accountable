import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useDeals, useOrganizations, useSaveContact } from "../../api/hooks";
import type { Contact } from "../../api/types";
import { useToast } from "../../app/toast";
import { Field } from "../../components/Field";
import { SidePanel } from "../../components/SidePanel";
import { applyServerErrors, blankToNull, idOrNull } from "../../lib/forms";
import { plural } from "../../lib/format";
import { STATUSES, STATUS_LABEL } from "../../lib/stages";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address, like name@company.com"),
  phone: z.string(),
  job_title: z.string(),
  organization_id: z.string(),
  status: z.enum(STATUSES),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "email", "phone", "job_title", "organization_id", "status"] as const;

export function ContactForm({
  contact,
  presetOrganizationId,
  onClose,
  onSaved,
}: {
  contact?: Contact;
  presetOrganizationId?: number;
  onClose: () => void;
  onSaved?: (c: Contact) => void;
}) {
  const save = useSaveContact(contact?.id);
  const orgs = useOrganizations();
  const deals = useDeals();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: contact?.name ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      job_title: contact?.job_title ?? "",
      organization_id: String(contact?.organization_id ?? presetOrganizationId ?? ""),
      status: contact?.status ?? "lead",
    },
  });

  // C6: moving to another organization clears them as main contact on the old one's deals.
  const newOrg = idOrNull(watch("organization_id"));
  const affected =
    contact && newOrg !== contact.organization_id
      ? (deals.data ?? []).filter((d) => d.main_contact_id === contact.id && d.organization_id !== newOrg).length
      : 0;

  const onSubmit = handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        name: v.name.trim(),
        email: blankToNull(v.email),
        phone: blankToNull(v.phone),
        job_title: blankToNull(v.job_title),
        organization_id: idOrNull(v.organization_id),
        status: v.status,
      });
      toast(
        saved.cleared_deals
          ? `Contact saved. Removed as main contact on ${plural(saved.cleared_deals, "deal")}.`
          : "Contact saved",
      );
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
      title={contact ? "Edit contact" : "Add contact"}
      dirty={isDirty}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="contact-form" className="btn btn-primary" disabled={isSubmitting}>
            Save
          </button>
        </>
      }
    >
      <form id="contact-form" className="form-grid" onSubmit={onSubmit} noValidate>
        <Field label="Name" error={errors.name?.message}>
          <input className="input" autoFocus {...register("name")} />
        </Field>
        <div className="form-row">
          <Field label="Email" error={errors.email?.message}>
            <input className="input" type="email" {...register("email")} />
          </Field>
          <Field label="Phone" error={errors.phone?.message}>
            <input className="input" type="tel" {...register("phone")} />
          </Field>
        </div>
        <Field label="Job title" error={errors.job_title?.message}>
          <input className="input" {...register("job_title")} />
        </Field>
        <Field label="Organization" error={errors.organization_id?.message}>
          <select className="select" {...register("organization_id")} value={watch("organization_id")}>
            <option value="">No organization</option>
            {(orgs.data ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        {affected > 0 && (
          <p className="warning" role="status">
            {plural(affected, "deal")} affected: {contact?.name} will no longer be the main contact on{" "}
            {affected === 1 ? "it" : "them"}.
          </p>
        )}
        <Field label="Status" error={errors.status?.message}>
          <select className="select" {...register("status")}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
      </form>
    </SidePanel>
  );
}
