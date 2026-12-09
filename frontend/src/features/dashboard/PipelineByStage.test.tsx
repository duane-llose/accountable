import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { dashboard } from '../../test/dashboardData';
import { PipelineByStage } from './PipelineByStage';

function renderChart() {
  const data = dashboard();
  renderWithProviders(
    <Routes>
      <Route
        path="/"
        element={
          <PipelineByStage
            stages={data.pipeline_by_stage}
            late={data.late}
            closing={data.closing_this_month}
            today={data.today}
          />
        }
      />
      <Route path="/pipeline" element={<h1>Pipeline board</h1>} />
    </Routes>,
  );
}

describe('PipelineByStage', () => {
  it('splits the bar by the stages that hold value, with the total', () => {
    renderChart();
    const bar = screen.getByRole('list', { name: 'Open pipeline by stage' });
    const parts = within(bar).getAllByRole('button');
    expect(parts.map((p) => p.getAttribute('aria-label'))).toEqual([
      'New: 4 deals, $100,000, expected $10,000. Open the pipeline.',
      'Qualified: 3 deals, $300,000, expected $75,000. Open the pipeline.',
      'Negotiation: 1 deal, $85,000, expected $63,750. Open the pipeline.',
    ]);
    expect(screen.getByText('$485,000')).toBeInTheDocument();
  });

  it('lists every stage in the legend, and the late and closing figures', () => {
    renderChart();
    expect(screen.getAllByRole('link', { name: /Proposal/ })[0]).toHaveAttribute(
      'href',
      '/pipeline',
    );
    expect(screen.getByTestId('late-figure')).toHaveTextContent('Late 2 open deals$30,000');
    expect(screen.getByTestId('closing-figure')).toHaveTextContent('Closing in June$45,000');
  });

  it("shows a stage's exact figures on hover and focus", () => {
    renderChart();
    const qualified = screen.getByRole('button', { name: /^Qualified:/ });

    fireEvent.mouseEnter(qualified);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Qualified$300,000 · 3 dealsExpected $75,000 · 62% of the pipeline',
    );
    fireEvent.mouseLeave(qualified);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fireEvent.focus(qualified);
    expect(screen.getByRole('status')).toHaveTextContent('Qualified');
    fireEvent.blur(qualified);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('opens the pipeline when a stage is clicked', async () => {
    renderChart();
    await userEvent.click(screen.getByRole('button', { name: /^New:/ }));
    expect(screen.getByRole('heading', { name: 'Pipeline board' })).toBeInTheDocument();
  });

  it('gives the same figures as a table', async () => {
    renderChart();
    await userEvent.click(screen.getByRole('button', { name: 'View as table' }));
    const table = screen.getByRole('table', { name: 'Open pipeline by stage' });
    expect(within(table).getAllByRole('row')).toHaveLength(5);
    expect(within(table).getByRole('row', { name: /Proposal/ })).toHaveTextContent('Proposal0$0$0');
  });
});
