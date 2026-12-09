import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useContacts, useOrganizations, useSaveDeal } from "../../api/hooks";
import type { Deal, DealInput } from "../../api/types";
import { useToast } from "../../app/toast";
import { Field } from "../../components/Field";
import { SidePanel } from "../../components/SidePanel";
import { applyServerErrors, idOrNull } from "../../lib/forms";
import { centsToInput, parseDollars } from "../../lib/format";
import { isClosed, todayISO, USUAL_PROBABILITY } from "../../lib/rules";
import { STAGES, STAGE_LABEL, type Stage } from "../../lib/stages";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  organization_id: z.string(),
  main_contact_id: z.string(),
  stage: z.enum(STAGES, { message: "Stage is required" }),
  value: z
    .string()
    .trim()
    .min(1, "Value is required")
    .refine((v) => parseDollars(v) !== null, "Enter an amount in US dollars, like 48200")
    .refine((v) => (parseDollars(v) ?? 0) >= 0, "Value must be zero or more"),
  probability: z
    .string()
    .trim()
    .refine((v) => /^\d{1,3}$/.test(v) && Number(v) <= 100, "Probability must be between 0 and 100"),
  close_date: z.string(),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "organization_id", "main_contact_id", "stage", "value", "probability", "close_date"] as const;

export interface DealFormProps {
  deal?: Deal;
  preset?: { organization_id?: number; stage?: Stage; main_contact_id?: number };
  onClose: () => void;
  onSaved?: (d: Deal) => void;
}

export function DealForm({ deal, preset, onClose, onSaved }: DealFormProps) {
  const save = useSaveDeal(deal?.id);
  const orgs = useOrganizations();
  const contacts = useContacts();
  const toast = useToast();
  const [warning, setWarning] = useState<string | null>(null);
  // C4: whether probability and close date were typed by hand in this form.
  const [handProbability, setHandProbability] = useState(false);
  const [handClose, setHandClose] = useState(false);
  const initialStage = deal?.stage ?? preset?.stage ?? "new";
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: String(deal?.organization_id ?? preset?.organization_id ?? ""),
      main_contact_id: String(deal?.main_contact_id ?? preset?.main_contact_id ?? ""),
      stage: initialStage,
      value: deal ? centsToInput(deal.value) : "",
      probability: String(deal?.probability ?? USUAL_PROBABILITY[initialStage]),
      close_date: deal?.close_date ?? "",
    },
  });

  const orgId = idOrNull(watch("organization_id"));
  const all = contacts.data ?? [];
  const choices = all.filter((c) => c.organization_id === orgId);
  const hasLoners = all.some((c) => c.organization_id === null);
  const pickerDisabled = orgId === null && !hasLoners; // R-DEAL-2

  const stageField = register("stage");
  const orgField = register("organization_id");
  const probabilityField = register("probability");
  const closeField = register("close_date");

  const onSubmit = handleSubmit(async (v) => {
    const body: DealInput = {
      name: v.name.trim(),
      organization_id: idOrNull(v.organization_id),
      main_contact_id: idOrNull(v.main_contact_id),
      stage: v.stage,
      value: parseDollars(v.value)!,
      close_date: v.close_date || null,
    };
    // C4: the probability is sent only when it was changed by hand.
    if (handProbability) body.probability = Number(v.probability);
    try {
      const saved = await save.mutateAsync(body);
      toast("Deal saved");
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
      title={deal ? "Edit deal" : "Add deal"}
      dirty={isDirty}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="deal-form" className="btn btn-primary" disabled={isSubmitting}>
            Save
          </button>
        </>
      }
    >
      <form id="deal-form" className="form-grid" onSubmit={onSubmit} noValidate>
        <Field label="Name" error={errors.name?.message}>
          <input className="input" autoFocus {...register("name")} />
        </Field>
        <Field label="Organization" error={errors.organization_id?.message}>
          <select
            className="select"
            {...orgField}
            value={watch("organization_id")}
            onChange={(e) => {
              orgField.onChange(e);
              // C6: a main contact from another organization is cleared, with a warning.
              const next = idOrNull(e.target.value);
              const current = all.find((c) => c.id === idOrNull(getValues("main_contact_id")));
              if (current && current.organization_id !== next) {
                setValue("main_contact_id", "", { shouldDirty: true });
                const where = orgs.data?.find((o) => o.id === next)?.name;
                setWarning(
                  `${current.name} isn't at ${where ?? "no organization"}, so they will no longer be the main contact.`,
                );
              }
            }}
          >
            <option value="">No organization</option>
            {(orgs.data ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        {warning && (
          <p className="warning" role="status">
            {warning}
          </p>
        )}
        <Field
          label="Main contact"
          error={errors.main_contact_id?.message}
          hint={pickerDisabled ? "Choose an organization first" : undefined}
        >
          <select className="select" disabled={pickerDisabled} {...register("main_contact_id")} value={watch("main_contact_id")}>
            <option value="">No main contact</option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="form-row">
          <Field label="Stage" error={errors.stage?.message}>
            <select
              className="select"
              {...stageField}
              onChange={(e) => {
                stageField.onChange(e);
                const s = e.target.value as Stage;
                // Show the rules straight away (R-RULE-2/3, C4); the server applies them too.
                if (!handProbability) setValue("probability", String(USUAL_PROBABILITY[s]), { shouldDirty: true });
                if (isClosed(s) && !handClose && s !== deal?.stage) setValue("close_date", todayISO(), { shouldDirty: true });
              }}
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Value (USD)" error={errors.value?.message}>
            <input className="input num" inputMode="decimal" placeholder="48200" {...register("value")} />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Probability of close (%)" error={errors.probability?.message}>
            <input
              className="input num"
              inputMode="numeric"
              {...probabilityField}
              onChange={(e) => {
                setHandProbability(true);
                probabilityField.onChange(e);
              }}
            />
          </Field>
          <Field label="Close date" error={errors.close_date?.message}>
            <input
              className="input"
              type="date"
              {...closeField}
              onChange={(e) => {
                setHandClose(true);
                closeField.onChange(e);
              }}
            />
          </Field>
        </div>
      </form>
    </SidePanel>
  );
}
