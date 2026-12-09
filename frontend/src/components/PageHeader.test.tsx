import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageHeader } from './PageHeader';

describe('PageHeader', () => {
  it('shows the title, and the subtitle and actions when given', () => {
    const { rerender } = render(<PageHeader title="Deals" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();

    rerender(
      <PageHeader title="Deals" subtitle="Every deal" actions={<button>Add deal</button>} />,
    );
    expect(screen.getByText('Every deal')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add deal' })).toBeVisible();
  });
});
