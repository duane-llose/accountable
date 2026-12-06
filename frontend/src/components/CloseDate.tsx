import type { Deal } from '../api/types';
import { formatDate } from '../lib/format';
import { LateBadge } from './Badge';

/** The close date, in Raspberry with a Late badge when the deal is late (R9). */
export function CloseDate({ deal }: { deal: Pick<Deal, 'close_date' | 'late'> }) {
  return deal.late ? (
    <span className="cell-late">
      <span className="late-date mono">{formatDate(deal.close_date)}</span>
      <LateBadge />
    </span>
  ) : (
    <span className="mono">{formatDate(deal.close_date)}</span>
  );
}
