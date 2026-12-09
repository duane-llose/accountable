import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useEffectEvent, useId, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useDeal, useMeta, useSaveDeal } from '../../api/hooks';
import type { Deal, Ref, StageKey } from '../../api/types';
import { EntityPicker } from '../../components/EntityPicker';
import { Field, applyServerErrors } from '../../components/Field';
import { RecordDialog } from '../../components/RecordDialog';
import { Skeleton } from '../../components/Skeleton';
import { addDays, todayIso } from '../../lib/format';
import { makeContactPicker, useOrganizationPicker } from '../../lib/pickers';
import { STAGES, isOpenStage } from '../../lib/stages';

const ref = z.object({ id: z.number(), name: z.string() });

const wholeNumber = (message: string) => z.string().trim().min(1, message).regex(/^\d+$/, message);

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  organization: ref.nullable().refine((v) => Boolean(v), 'Choose an organization.'),
  contact: ref.nullable(),
  stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
  value: wholeNumber('Enter a whole number of dollars, 0 or more.'),
  probability: wholeNumber('Enter a number from 0 to 100.').refine(
    (v) => Number(v) <= 100,
    'Enter a number from 0 to 100.',
  ),
  close_date: z.string().min(1, 'Choose a close date.'),
});

type Values = z.infer<typeof schema>;
const FIELDS = [
  'name',
  'organization',
  'contact',
  'stage',
  'value',
  'probability',
  'close_date',
] as const;
const RENAME = { organization_id: 'organization', contact_id: 'contact', value_cents: 'value' };

/** Fallback when /api/meta hasn't loaded; the backend's values. */
const DEFAULT_PROBABILITY: Record<StageKey, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

type Initial = { organization?: Ref | null; contact?: Ref | null; stage?: StageKey };

type Props = {
  open: boolean;
  editId?: number;
  /** Starting values for a new deal (R14, R30). */
  initial?: Initial;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
};

function dealValues(deal: Deal): Values {
  return {
    name: deal.name,
    organization: deal.organization,
    contact: deal.contact,
    stage: deal.stage,
    value: String(Math.round(deal.value_cents / 100)),
    probability: String(deal.probability),
    close_date: deal.close_date,
  };
}

function newDealValues(
  initial: Initial | undefined,
  probabilities: Record<StageKey, number>,
): Values {
  const stage = initial?.stage ?? 'new';
  return {
    name: '',
    organization: initial?.organization ?? null,
    contact: initial?.contact ?? null,
    stage,
    value: '',
    probability: String(probabilities[stage]),
    close_date: isOpenStage(stage) ? addDays(todayIso(), 30) : todayIso(),
  };
}

export function DealForm({ open, editId, initial, onClose, onSaved }: Props) {
  const formId = useId();
  const meta = useMeta();
  const record = useDeal(open && editId ? editId : NaN);
  const save = useSaveDeal();
  const loading = Boolean(editId) && !record.data;

  const probabilities = useMemo(() => {
    const fromMeta = meta.data?.stages;
    return fromMeta
      ? (Object.fromEntries(fromMeta.map((s) => [s.key, s.probability])) as Record<
          StageKey,
          number
        >)
      : DEFAULT_PROBABILITY;
  }, [meta.data]);

  const toValues = (deal?: Deal): Values =>
    deal ? dealValues(deal) : newDealValues(initial, probabilities);

  const { register, handleSubmit, reset, setError, setValue, control, formState } = useForm<Values>(
    {
      resolver: zodResolver(schema),
      defaultValues: toValues(),
    },
  );

  // An Effect Event, so `initial` is read when the form opens: a new object
  // for it on a later render mustn't wipe what's been typed.
  const resetTo = useEffectEvent((deal?: Deal) => reset(toValues(deal)));

  useEffect(() => {
    if (open) resetTo(editId ? record.data : undefined);
  }, [open, editId, record.data]);

  const organization = useWatch({ control, name: 'organization' });
  const useContactPicker = useMemo(() => makeContactPicker(organization?.id), [organization?.id]);

  const stageField = register('stage', {
    // R13: a new stage takes its probability; Won and Lost close today.
    onChange: (event) => {
      const stage = event.target.value as StageKey;
      setValue('probability', String(probabilities[stage]), { shouldDirty: true });
      if (!isOpenStage(stage)) setValue('close_date', todayIso(), { shouldDirty: true });
    },
  });

  const submit = handleSubmit((values) => {
    const data = {
      name: values.name,
      organization_id: values.organization!.id,
      contact_id: values.contact?.id ?? null,
      stage: values.stage,
      value_cents: Number(values.value) * 100,
      probability: Number(values.probability),
      close_date: values.close_date,
    };
    save.mutate(
      { id: editId, data },
      {
        onSuccess: (saved) => {
          onSaved?.(saved);
          onClose();
        },
        onError: (error) => applyServerErrors(error, setError, FIELDS, RENAME),
      },
    );
  });

  return (
    <RecordDialog
      open={open}
      onClose={onClose}
      title={editId ? 'Edit deal' : 'Add deal'}
      dirty={formState.isDirty}
      formId={formId}
      saving={save.isPending}
    >
      {loading ? (
        <Skeleton height={300} />
      ) : (
        <form id={formId} className="form" onSubmit={submit} noValidate>
          <Field label="Name" required error={formState.errors.name}>
            {(props) => <input {...props} {...register('name')} autoComplete="off" />}
          </Field>
          <div className="form-row">
            <Field label="Organization" required error={formState.errors.organization}>
              {(props) => (
                <Controller
                  control={control}
                  name="organization"
                  render={({ field }) => (
                    <EntityPicker
                      id={props.id}
                      invalid={props['aria-invalid']}
                      describedBy={props['aria-describedby']}
                      value={field.value}
                      onChange={(option) =>
                        field.onChange(option ? { id: option.id, name: option.name } : null)
                      }
                      useOptions={useOrganizationPicker}
                      placeholder="Choose an organization"
                    />
                  )}
                />
              )}
            </Field>
            <Field label="Main contact" error={formState.errors.contact}>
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
                      useOptions={useContactPicker}
                      placeholder="No main contact"
                      noneLabel="No main contact"
                    />
                  )}
                />
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Stage" required error={formState.errors.stage}>
              {(props) => (
                <select {...props} {...stageField}>
                  {STAGES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Value (USD)" required error={formState.errors.value}>
              {(props) => (
                <div className="input-prefix">
                  <span aria-hidden="true">$</span>
                  <input {...props} {...register('value')} inputMode="numeric" autoComplete="off" />
                </div>
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Probability of close" error={formState.errors.probability}>
              {(props) => (
                <div className="input-suffix">
                  <input
                    {...props}
                    {...register('probability')}
                    inputMode="numeric"
                    autoComplete="off"
                  />
                  <span aria-hidden="true">%</span>
                </div>
              )}
            </Field>
            <Field label="Close date" required error={formState.errors.close_date}>
              {(props) => <input {...props} {...register('close_date')} type="date" />}
            </Field>
          </div>
        </form>
      )}
    </RecordDialog>
  );
}
