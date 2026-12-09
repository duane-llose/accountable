import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { Field, applyServerErrors } from './Field';

describe('Field', () => {
  it('labels its control and marks it required', () => {
    render(<Field label="Name" required children={(props) => <input {...props} />} />);
    expect(screen.getByRole('textbox', { name: /^Name\s*\(required\)$/ })).toBeVisible();
  });

  it('shows a hint until there is an error, which replaces it', () => {
    const { rerender } = render(
      <Field label="Website" hint="Such as acme.com" children={(props) => <input {...props} />} />,
    );
    const input = screen.getByRole('textbox', { name: 'Website' });
    expect(input).toHaveAccessibleDescription('Such as acme.com');
    expect(input).not.toBeInvalid();

    rerender(
      <Field
        label="Website"
        hint="Such as acme.com"
        error={{ message: 'Enter a web address.' }}
        children={(props) => <input {...props} />}
      />,
    );
    expect(input).toHaveAccessibleDescription('Enter a web address.');
    expect(input).toBeInvalid();
    expect(screen.queryByText('Such as acme.com')).toBeNull();
  });
});

describe('applyServerErrors', () => {
  it('puts 422 errors under the fields they name, renamed where asked', () => {
    const setError = vi.fn();
    const error = new ApiError(422, 'Invalid.', {
      organization_id: 'Choose an organization.',
      unknown: 'Ignored.',
    });
    expect(
      applyServerErrors(error, setError, ['organization'], { organization_id: 'organization' }),
    ).toBe(true);
    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith('organization', {
      type: 'server',
      message: 'Choose an organization.',
    });
  });

  it('returns false when no field matches, or the error is not a 422', () => {
    const setError = vi.fn();
    expect(
      applyServerErrors(new ApiError(422, 'Invalid.', { other: 'x' }), setError, ['name']),
    ).toBe(false);
    expect(applyServerErrors(new ApiError(500, 'Boom.'), setError, ['name'])).toBe(false);
    expect(applyServerErrors(new Error('boom'), setError, ['name'])).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});
