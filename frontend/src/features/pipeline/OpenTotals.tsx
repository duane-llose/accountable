import type { ColumnTotals } from '../../api/types';
import { count, money } from '../../lib/format';

/** The open pipeline above the board (R27). */
export function OpenTotals({ totals }: { totals: ColumnTotals }) {
  return (
    <section className="panel open-totals" aria-label="Open pipeline">
      <dl className="open-totals-figures">
        <div>
          <dt>Open deals</dt>
          <dd className="mono" data-testid="open-count">
            {count(totals.count)}
          </dd>
        </div>
        <div>
          <dt>Total value</dt>
          <dd className="mono" data-testid="open-value">
            {money(totals.value_cents)}
          </dd>
        </div>
        <div>
          <dt>Expected revenue</dt>
          <dd className="mono" data-testid="open-expected">
            {money(totals.expected_cents)}
          </dd>
        </div>
      </dl>
      <p className="panel-note">Won and Lost are not counted in these totals</p>
    </section>
  );
}
