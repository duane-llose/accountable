import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ChartPanel } from './ChartPanel';

function renderPanel(note?: string) {
  render(
    <ChartPanel title="Revenue" note={note} table={<table aria-label="Revenue figures" />}>
      <div role="img" aria-label="Revenue chart" />
    </ChartPanel>,
  );
}

describe('ChartPanel', () => {
  it('shows the chart under its title, with the note', () => {
    renderPanel('USD');
    expect(screen.getByRole('region', { name: 'Revenue' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Revenue chart' })).toBeInTheDocument();
    expect(screen.getByText('USD')).toBeInTheDocument();
  });

  it('switches between the chart and the table', async () => {
    renderPanel();
    const toggle = screen.getByRole('button', { name: 'View as table' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(toggle);
    expect(screen.getByRole('table', { name: 'Revenue figures' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Revenue chart' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'View as chart' }));
    expect(screen.getByRole('img', { name: 'Revenue chart' })).toBeInTheDocument();
  });
});
