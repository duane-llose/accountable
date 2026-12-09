import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useMeta, useOrganization, useSaveOrganization } from '../../api/hooks';
import type { Organization } from '../../api/types';
import { Field, applyServerErrors } from '../../components/Field';
import { RecordDialog } from '../../components/RecordDialog';
import { Skeleton } from '../../components/Skeleton';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.'),
  website: z.string().trim(),
  industry: z.string().trim(),
  notes: z.string(),
});

type Values = z.infer<typeof schema>;
const FIELDS = ['name', 'website', 'industry', 'notes'] as const;

function toValues(record?: Organization): Values {
  return {
    name: record?.name ?? '',
    website: record?.website ?? '',
    industry: record?.industry ?? '',
    notes: record?.notes ?? '',
  };
}

type Props = {
  open: boolean;
  /** The organization to edit; none to add one. */
  editId?: number;
  onClose: () => void;
  onSaved?: (organization: Organization) => void;
};

export function OrganizationForm({ open, editId, onClose, onSaved }: Props) {
  const formId = useId();
  const meta = useMeta();
  const record = useOrganization(open && editId ? editId : NaN);
  const save = useSaveOrganization();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues() });
  const { register, handleSubmit, reset, setError, formState } = form;
  const loading = Boolean(editId) && !record.data;

  useEffect(() => {
    if (!open) return;
    reset(toValues(editId ? record.data : undefined));
  }, [open, editId, record.data, reset]);

  const submit = handleSubmit((values) => {
    const data = {
      name: values.name,
      website: values.website || null,
      industry: values.industry || null,
      notes: values.notes.trim() || null,
    };
    save.mutate(
      { id: editId, data },
      {
        onSuccess: (saved) => {
          onSaved?.(saved);
          onClose();
        },
        onError: (error) => applyServerErrors(error, setError, FIELDS),
      },
    );
  });

  const listId = `${formId}-industries`;

  return (
    <RecordDialog
      open={open}
      onClose={onClose}
      title={editId ? 'Edit organization' : 'Add organization'}
      dirty={formState.isDirty}
      formId={formId}
      saving={save.isPending}
    >
      {loading ? (
        <Skeleton height={200} />
      ) : (
        <form id={formId} className="form" onSubmit={submit} noValidate>
          <Field label="Name" required error={formState.errors.name}>
            {(props) => <input {...props} {...register('name')} autoComplete="off" />}
          </Field>
          <div className="form-row">
            <Field label="Website" error={formState.errors.website}>
              {(props) => (
                <input
                  {...props}
                  {...register('website')}
                  placeholder="example.com"
                  autoComplete="off"
                />
              )}
            </Field>
            <Field
              label="Industry"
              error={formState.errors.industry}
              hint="Pick from the list or type a new one"
            >
              {(props) => (
                <input {...props} {...register('industry')} list={listId} autoComplete="off" />
              )}
            </Field>
            <datalist id={listId}>
              {meta.data?.industries.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </div>
          <Field label="Notes" error={formState.errors.notes}>
            {(props) => <textarea {...props} {...register('notes')} rows={4} />}
          </Field>
        </form>
      )}
    </RecordDialog>
  );
}
