import type { ReactNode } from 'react';
import type { Tiles as TilesData } from '../../api/types';
import { count, formatMonthName, moneyShort, parseDate } from '../../lib/format';

/** The four tiles across the top of the dashboard (R33). */
export function Tiles({ tiles }: { tiles: TilesData }) {
  const won = tiles.won_this_month;
  const followUps = tiles.follow_ups;
  return (
    <>
      <Tile label="Open pipeline" figure={moneyShort(tiles.open_pipeline.value_cents)}>
        <b className="mono">{count(tiles.open_pipeline.count)}</b> open{' '}
        {tiles.open_pipeline.count === 1 ? 'deal' : 'deals'}
      </Tile>
      <Tile label="Expected revenue" figure={moneyShort(tiles.expected_cents)}>
        Value times probability of close
      </Tile>
      <Tile label="Won this month" figure={moneyShort(won.value_cents)}>
        <b className="mono">{count(won.count)}</b> {won.count === 1 ? 'deal' : 'deals'} so far ·{' '}
        {formatMonthName(parseDate(`${won.last_month}-01`))}{' '}
        <b className="mono">{moneyShort(won.last_month_value_cents)}</b>
      </Tile>
      <Tile
        label="Follow-ups due"
        figure={
          <span className={followUps.overdue > 0 ? 'tile-alert' : undefined}>
            {count(followUps.overdue)} <span className="tile-figure-word">overdue</span>
          </span>
        }
      >
        <b className="mono">{count(followUps.today)}</b> due today ·{' '}
        <b className="mono">{count(followUps.upcoming)}</b> in the next 7 days
      </Tile>
    </>
  );
}

function Tile({
  label,
  figure,
  children,
}: {
  label: string;
  figure: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel tile" aria-label={label}>
      <h2 className="tile-label">{label}</h2>
      <div className="tile-figure" data-testid="tile-figure">
        {figure}
      </div>
      <p className="tile-note">{children}</p>
    </section>
  );
}
