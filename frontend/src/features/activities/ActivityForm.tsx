import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useEffectEvent, useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useSaveActivity } from '../../api/hooks';
import type { ActivityType, Ref, TimelineEntry } from '../../api/types';
import { EntityPicker } from '../../components/EntityPicker';
import { Field, applyServerErrors } from '../../components/Field';
import { RecordDialog } from '../../components/RecordDialog';
import { Segmented } from '../../components/Segmented';
import { fromLocalInput, toLocalInput } from '../../lib/format';
import { makeContactPicker, useDealPicker } from '../../lib/pickers';
import { ACTIVITY_TYPES } from '../../lib/stages';

const ref = z.object({ id: z.number(), name: z.string() });

const schema = z
  .object({
    type: z.enum(['note', 'call', 'email']),
    contact: ref.nullable(),
    deal: ref.nullable(),
    description: z
      .string()
      .trim()
      .min(1, 'Enter a description.')
      .max(5000, 'Keep it under 5,000 characters.'),
    occurred_at: z.string().min(1, 'Choose when it happened.'),
    follow_up_date: z.string(),
  })
  .superRefine((values, ctx) => {
    // R23: an activity is linked to a contact, a deal or both.
    if (!values.contact && !values.deal) {
      ctx.addIssue({ code: 'custom', path: ['contact'], message: 'Choose a contact or a deal.' });
    }
  });

type Values = z.infer<typeof schema>;
const FIELDS = ['type', 'contact', 'deal', 'description', 'occurred_at', 'follow_up_date'] as const;
const RENAME = { contact_id: 'contact', deal_id: 'deal' };

const useAnyContact = makeContactPicker(undefined);

type Props = {
  open: boolean;
  /** The activity to edit; leave out to log a new one. */
  entry?: TimelineEntry | null;
  /** Starting links for a new activity, from the page it's logged on (R14, R23). */
  initial?: { contact?: Ref | null; deal?: Ref | null };
  onClose: () => void;
};

/** Log or edit an activity (R12, R23). */
export function ActivityForm({ open, entry, initial, onClose }: Props) {
  const formId = useId();
  const save = useSaveActivity();
  const editing = Boolean(entry);

  const toValues = (): Values => ({
    type: (entry?.type as ActivityType | undefined) ?? 'note',
    contact: entry ? entry.contact : (initial?.contact ?? null),
    deal: entry ? entry.deal : (initial?.deal ?? null),
    description: entry?.description ?? '',
    // A new activity happened now, when the form opens.
    occurred_at: toLocalInput(entry?.occurred_at ?? new Date().toISOString()),
    follow_up_date: entry?.follow_up_date ?? '',
  });

  const { register, handleSubmit, reset, setError, control, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: toValues(),
  });

  // An Effect Event, so `initial` is read when the form opens: a new object
  // for it on a later render mustn't wipe what's been typed.
  const resetForm = useEffectEvent(() => reset(toValues()));
  const entryId = entry?.id;

  useEffect(() => {
    if (open) resetForm();
  }, [open, entryId]);

  const submit = handleSubmit((values) => {
    const occurredUnchanged = !formState.dirtyFields.occurred_at;
    const data = {
      type: values.type,
      contact_id: values.contact?.id ?? null,
      deal_id: values.deal?.id ?? null,
      description: values.description,
      // The input holds minutes only. Left as it was, the time isn't sent: a
      // new activity is saved at the moment it's logged, and an edited one
      // keeps its exact stored time (the API shows times to the second, so
      // sending that back would round it), so timelines keep their order.
      occurred_at: occurredUnchanged ? undefined : fromLocalInput(values.occurred_at),
      follow_up_date: values.follow_up_date || null,
    };
    save.mutate(
      { id: entry?.id, data },
      {
        onSuccess: () => onClose(),
        onError: (error) => applyServerErrors(error, setError, FIELDS, RENAME),
      },
    );
  });

  return (
    <RecordDialog
      open={open}
      onClose={onClose}
      title={editing ? 'Edit activity' : 'Log activity'}
      dirty={formState.isDirty}
      formId={formId}
      saving={save.isPending}
    >
      <form id={formId} className="form" onSubmit={submit} noValidate>
        <div className="field">
          <span className="field-label">Type</span>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Segmented
                label="Type"
                value={field.value}
                options={ACTIVITY_TYPES.map((t) => ({ value: t.key, label: t.label }))}
                onChange={field.onChange}
              />
            )}
          />
        </div>
        <div className="form-row">
          <Field label="Contact" error={formState.errors.contact}>
            {(props) => (
              <Controller
                control={control}
                name="contact"
                render={({ field }) => (
                  <EntityPicker
                    id={props.id}
                    invalid={props['aria-invalid']}
                    describedBy={props['aria-describedby']}
                    value={field.value}
                    onChange={(option) =>
                      field.onChange(option ? { id: option.id, name: option.name } : null)
                    }
                    useOptions={useAnyContact}
                    placeholder="Choose a contact"
                    noneLabel="No contact"
                  />
                )}
              />
            )}
          </Field>
          <Field label="Deal" error={formState.errors.deal}>
            {(props) => (
              <Controller
                control={control}
                name="deal"
                render={({ field }) => (
                  <EntityPicker
                    id={props.id}
                    invalid={props['aria-invalid']}
                    describedBy={props['aria-describedby']}
                    value={field.value}
                    onChange={(option) =>
                      field.onChange(option ? { id: option.id, name: option.name } : null)
                    }
                    useOptions={useDealPicker}
                    placeholder="Choose a deal"
                    noneLabel="No deal"
                  />
                )}
              />
            )}
          </Field>
        </div>
        <Field label="Description" required error={formState.errors.description}>
          {(props) => <textarea {...props} {...register('description')} rows={4} />}
        </Field>
        <div className="form-row">
          <Field label="When it happened" required error={formState.errors.occurred_at}>
            {(props) => <input {...props} {...register('occurred_at')} type="datetime-local" />}
          </Field>
          <Field label="Follow-up date" error={formState.errors.follow_up_date} hint="Optional">
            {(props) => <input {...props} {...register('follow_up_date')} type="date" />}
          </Field>
        </div>
      </form>
    </RecordDialog>
  );
}
