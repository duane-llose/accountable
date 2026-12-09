import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CloseDate } from './CloseDate';
import { EmptyState } from './EmptyState';
import { Money } from './Money';
import { Panel } from './Panel';
import { PanelSkeleton, Skeleton, TableSkeleton } from './Skeleton';

describe('Panel', () => {
  it('has a heading, a note and actions', () => {
    render(
      <Panel title="Deals" note="3 deals" actions={<button type="button">Add deal</button>}>
        <p>Body</p>
      </Panel>,
    );
    expect(screen.getByRole('heading', { name: 'Deals', level: 2 })).toBeVisible();
    expect(screen.getByText('3 deals')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add deal' })).toBeVisible();
    expect(screen.getByText('Body')).toBeVisible();
  });

  it('can have a note without a title, or no head at all', () => {
    const { container, rerender } = render(<Panel note="Updated today">Body</Panel>);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Updated today')).toBeVisible();
    rerender(
      <Panel as="div" className="wide">
        Body
      </Panel>,
    );
    expect(container.querySelector('div.panel.wide')).toHaveTextContent('Body');
    expect(screen.queryByText('Updated today')).not.toBeInTheDocument();
  });
});

describe('Money', () => {
  it('shows whole dollars, or a short figure', () => {
    render(
      <>
        <Money cents={1_250_000} />
        <Money cents={125_000_000} short />
      </>,
    );
    expect(screen.getByText('$12,500')).toBeVisible();
    expect(screen.getByText('$1.25M')).toBeVisible();
  });
});

describe('CloseDate', () => {
  it('shows the date, with a Late badge when the deal is late', () => {
    const { rerender } = render(<CloseDate deal={{ close_date: '2026-07-01', late: false }} />);
    expect(screen.getByText('Jul 1, 2026')).toBeVisible();
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
    rerender(<CloseDate deal={{ close_date: '2026-06-01', late: true }} />);
    expect(screen.getByText('Jun 1, 2026')).toBeVisible();
    expect(screen.getByText('Late')).toBeVisible();
  });
});

describe('EmptyState', () => {
  it('shows a message and an optional action', () => {
    render(<EmptyState message="No deals yet." action={<button type="button">Add</button>} />);
    expect(screen.getByText('No deals yet.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add' })).toBeVisible();
  });
});

describe('Skeletons', () => {
  it('are announced as loading', () => {
    render(
      <>
        <TableSkeleton rows={2} columns={3} />
        <PanelSkeleton lines={2} height={120} />
        <PanelSkeleton />
        <Skeleton className="extra" />
      </>,
    );
    expect(screen.getAllByRole('status', { name: 'Loading' })).toHaveLength(3);
  });
});
