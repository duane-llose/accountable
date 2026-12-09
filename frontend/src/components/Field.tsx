import { useId, type ReactNode } from 'react';
import type { FieldError, FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../api/client';

type Props = {
  label: string;
  required?: boolean;
  error?: FieldError | { message?: string };
  hint?: string;
  /** Renders the control with the ids it needs for its label and error. */
  children: (props: {
    id: string;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
  }) => ReactNode;
};

/** A labelled form field with its error under it (R11). */
export function Field({ label, required, error, hint, children }: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [error?.message ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
        {required ? (
          <span className="field-required" aria-hidden="true">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </label>
      {children({
        id,
        'aria-invalid': error?.message ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && !error?.message ? (
        <span className="field-hint" id={hintId}>
          {hint}
        </span>
      ) : null}
      {error?.message ? (
        <span className="field-error" id={errorId}>
          {error.message}
        </span>
      ) : null}
    </div>
  );
}

/** Puts the server's 422 field errors under the matching fields. `rename`
 * maps API field names to form field names. Returns false if none matched. */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
  rename: Record<string, string> = {},
): boolean {
  if (!(error instanceof ApiError) || error.status !== 422) return false;
  let matched = false;
  for (const [apiName, message] of Object.entries(error.fieldErrors)) {
    const name = rename[apiName] ?? apiName;
    if (fields.includes(name)) {
      setError(name as Path<T>, { type: 'server', message });
      matched = true;
    }
  }
  return matched;
}
