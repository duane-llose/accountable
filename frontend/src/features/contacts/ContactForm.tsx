import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useEffectEvent, useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useContact, useSaveContact } from '../../api/hooks';
import type { Contact, Ref } from '../../api/types';
import { EntityPicker } from '../../components/EntityPicker';
import { Field, applyServerErrors } from '../../components/Field';
import { RecordDialog } from '../../components/RecordDialog';
import { Skeleton } from '../../components/Skeleton';
import { useOrganizationPicker } from '../../lib/pickers';
import { STATUSES } from '../../lib/stages';

const schema = z.object({
  first_name: z.string().trim().min(1, 'Enter a first name.'),
  last_name: z.string().trim().min(1, 'Enter a last name.'),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email address.')]),
  phone: z.string().trim(),
  job_title: z.string().trim(),
  organization: z.object({ id: z.number(), name: z.string() }).nullable(),
  status: z.enum(['lead', 'qualified', 'customer']),
});

type Values = z.infer<typeof schema>;
const FIELDS = [
  'first_name',
  'last_name',
  'email',
  'phone',
  'job_title',
  'organization',
  'status',
] as const;

function toValues(record?: Contact, organization?: Ref | null): Values {
  return {
    first_name: record?.first_name ?? '',
    last_name: record?.last_name ?? '',
    email: record?.email ?? '',
    phone: record?.phone ?? '',
    job_title: record?.job_title ?? '',
    organization: record ? record.organization : (organization ?? null),
    status: record?.status ?? 'lead',
  };
}

type Props = {
  open: boolean;
  editId?: number;
  /** Starts a new contact at this organization (R14). */
  organization?: Ref | null;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
};

export function ContactForm({ open, editId, organization, onClose, onSaved }: Props) {
  const formId = useId();
  const record = useContact(open && editId ? editId : NaN);
  const save = useSaveContact();
  const { register, handleSubmit, reset, setError, control, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: toValues(undefined, organization),
  });
  const loading = Boolean(editId) && !record.data;

  // Keyed on the organization's id, so a new object for the same one
  // doesn't wipe what's been typed.
  const organizationId = organization?.id;
  const resetTo = useEffectEvent((contact?: Contact) => reset(toValues(contact, organization)));

  useEffect(() => {
    if (open) resetTo(editId ? record.data : undefined);
  }, [open, editId, record.data, organizationId]);

  const submit = handleSubmit((values) => {
    const data = {
      first_name: values.first_name,
      last_name: values.last_name,
      email: values.email || null,
      phone: values.phone || null,
      job_title: values.job_title || null,
      organization_id: values.organization?.id ?? null,
      status: values.status,
    };
    save.mutate(
      { id: editId, data },
      {
        onSuccess: (saved) => {
          onSaved?.(saved);
          onClose();
        },
        onError: (error) =>
          applyServerErrors(error, setError, FIELDS, { organization_id: 'organization' }),
      },
    );
  });

  return (
    <RecordDialog
      open={open}
      onClose={onClose}
      title={editId ? 'Edit contact' : 'Add contact'}
      dirty={formState.isDirty}
      formId={formId}
      saving={save.isPending}
    >
      {loading ? (
        <Skeleton height={240} />
      ) : (
        <form id={formId} className="form" onSubmit={submit} noValidate>
          <div className="form-row">
            <Field label="First name" required error={formState.errors.first_name}>
              {(props) => <input {...props} {...register('first_name')} autoComplete="off" />}
            </Field>
            <Field label="Last name" required error={formState.errors.last_name}>
              {(props) => <input {...props} {...register('last_name')} autoComplete="off" />}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Email" error={formState.errors.email}>
              {(props) => (
                <input {...props} {...register('email')} type="email" autoComplete="off" />
              )}
            </Field>
            <Field label="Phone" error={formState.errors.phone}>
              {(props) => <input {...props} {...register('phone')} type="tel" autoComplete="off" />}
            </Field>
          </div>
          <Field label="Job title" error={formState.errors.job_title}>
            {(props) => <input {...props} {...register('job_title')} autoComplete="off" />}
          </Field>
          <div className="form-row">
            <Field label="Organization" error={formState.errors.organization}>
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
                      placeholder="No organization"
                      noneLabel="No organization"
                    />
                  )}
                />
              )}
            </Field>
            <Field label="Status" required error={formState.errors.status}>
              {(props) => (
                <select {...props} {...register('status')}>
                  {STATUSES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        </form>
      )}
    </RecordDialog>
  );
}
