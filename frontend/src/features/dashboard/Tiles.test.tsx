import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { dashboard } from '../../test/dashboardData';
import { Tiles } from './Tiles';

function tile(name: string) {
  return screen.getByRole('region', { name });
}

describe('Tiles', () => {
  it('shows the four figures with their notes', () => {
    render(<Tiles tiles={dashboard().tiles} />);

    expect(within(tile('Open pipeline')).getByTestId('tile-figure')).toHaveTextContent('$485k');
    expect(tile('Open pipeline')).toHaveTextContent('12 open deals');
    expect(within(tile('Expected revenue')).getByTestId('tile-figure')).toHaveTextContent('$210k');
    expect(tile('Won this month')).toHaveTextContent('1 deal so far');
    expect(tile('Won this month')).toHaveTextContent('May $200k');
    expect(tile('Follow-ups due')).toHaveTextContent('2 overdue');
    expect(tile('Follow-ups due')).toHaveTextContent('1 due today · 4 in the next 7 days');
  });

  it('uses singular and plural words, and alerts only when follow-ups are overdue', () => {
    const tiles = dashboard().tiles;
    tiles.open_pipeline.count = 1;
    tiles.won_this_month.count = 3;
    tiles.follow_ups.overdue = 0;
    render(<Tiles tiles={tiles} />);

    expect(tile('Open pipeline')).toHaveTextContent('1 open deal');
    expect(tile('Won this month')).toHaveTextContent('3 deals so far');
    const figure = within(tile('Follow-ups due')).getByTestId('tile-figure');
    expect(figure).toHaveTextContent('0 overdue');
    expect(figure.querySelector('.tile-alert')).toBeNull();
  });
});
