// Log or edit an activity on a contact or a deal (R-ACT-1, R-ACT-2).
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useSaveActivity } from "../api/hooks";
import type { ActivityType, TimelineEntry } from "../api/types";
import { useToast } from "../app/toast";
import { applyServerErrors, blankToNull } from "../lib/forms";
import { toLocalInput } from "../lib/format";
import { Field } from "./Field";
import { SidePanel } from "./SidePanel";
import { TYPE_ICON, TYPE_LABEL } from "./Timeline";

const schema = z.object({
  type: z.enum(["note", "call", "email"], { message: "Type is required" }),
  description: z.string().trim().min(1, "Description is required"),
  occurred_at: z.string().min(1, "Date is required"),
  follow_up_date: z.string(),
  done: z.boolean(),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["type", "description", "occurred_at", "follow_up_date", "done"] as const;

export interface ActivityFormProps {
  link: { contact_id: number } | { deal_id: number };
  activity?: TimelineEntry;
  onClose: () => void;
}

export function ActivityForm({ link, activity, onClose }: ActivityFormProps) {
  const save = useSaveActivity(activity?.id);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: (activity?.type as ActivityType) ?? "note",
      description: activity?.description ?? "",
      occurred_at: activity ? activity.at.slice(0, 16) : toLocalInput(),
      follow_up_date: activity?.follow_up_date ?? "",
      done: activity?.done ?? false,
    },
  });
  const type = watch("type");
  const follow = watch("follow_up_date");

  const onSubmit = handleSubmit(async (v) => {
    const body = {
      type: v.type,
      description: v.description.trim(),
      occurred_at: v.occurred_at.length === 16 ? `${v.occurred_at}:00` : v.occurred_at,
      follow_up_date: blankToNull(v.follow_up_date),
      done: v.done,
    };
    try {
      await save.mutateAsync(activity ? body : { ...body, ...link });
      toast(activity ? "Activity saved" : "Activity logged");
      onClose();
    } catch (e) {
      const left = applyServerErrors(e, setError, FIELDS);
      if (left) toast(left, "error");
    }
  });

  return (
    <SidePanel
      open
      title={activity ? "Edit activity" : "Log activity"}
      dirty={isDirty}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="activity-form" className="btn btn-primary" disabled={isSubmitting}>
            {activity ? "Save" : "Log activity"}
          </button>
        </>
      }
    >
      <form id="activity-form" className="form-grid" onSubmit={onSubmit} noValidate>
        <div className="field">
          <span className="label" id="activity-type-label">
            Type
          </span>
          <div className="segmented" role="radiogroup" aria-labelledby="activity-type-label">
            {(["note", "call", "email"] as const).map((t) => {
              const Icon = TYPE_ICON[t];
              return (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => setValue("type", t, { shouldDirty: true })}
                >
                  <Icon size={14} /> {TYPE_LABEL[t]}
                </button>
              );
            })}
          </div>
          {errors.type && <span className="error">{errors.type.message}</span>}
        </div>
        <Field label="Description" error={errors.description?.message}>
          <textarea className="textarea" {...register("description")} placeholder="What happened, or what needs to happen" />
        </Field>
        <Field label="When" error={errors.occurred_at?.message}>
          <input className="input" type="datetime-local" {...register("occurred_at")} />
        </Field>
        <Field label="Follow-up date" hint="Optional. Shows on the dashboard until it's marked done." error={errors.follow_up_date?.message}>
          <input className="input" type="date" {...register("follow_up_date")} />
        </Field>
        {follow && (
          <label className="check">
            <input type="checkbox" {...register("done")} /> Follow-up done
          </label>
        )}
      </form>
    </SidePanel>
  );
}
