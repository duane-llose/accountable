import { forwardRef, memo, type HTMLAttributes } from 'react';
import type { Deal } from '../../api/types';
import { LateBadge } from '../../components/Badge';
import { formatDate, formatMonthDay, initials, money } from '../../lib/format';

type Props = HTMLAttributes<HTMLDivElement> & {
  deal: Deal;
  state?: 'idle' | 'placeholder' | 'overlay';
};

/** A deal on the board (R28): name, organization, value and close date, and
 * the main contact, with the Late badge when it applies. Memoized: a board can
 * hold thousands, and a drag mustn't redraw them all. */
export const DealCard = memo(
  forwardRef<HTMLDivElement, Props>(function DealCard(
    { deal, state = 'idle', className, ...rest },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className={['deal-card', `is-${state}`, deal.late ? 'is-late' : '', className]
          .filter(Boolean)
          .join(' ')}
        data-deal-id={deal.id}
        {...rest}
      >
        <div className="deal-card-name">{deal.name}</div>
        <div className="deal-card-org">{deal.organization.name}</div>
        <div className="deal-card-figures">
          <span className="mono deal-card-value">{money(deal.value_cents)}</span>
          <span className="mono deal-card-date" title={`Closes ${formatDate(deal.close_date)}`}>
            {formatMonthDay(deal.close_date)}
          </span>
        </div>
        <div className="deal-card-contact">
          {deal.contact ? (
            <>
              <span className="avatar" aria-hidden="true">
                {initials(deal.contact.name)}
              </span>
              <span className="deal-card-contact-name">{deal.contact.name}</span>
            </>
          ) : (
            <span className="muted">No main contact</span>
          )}
          {deal.late ? <LateBadge /> : null}
        </div>
      </div>
    );
  }),
);

/** What a screen reader hears for a card. */
export function cardLabel(deal: Deal): string {
  const contact = deal.contact ? `, ${deal.contact.name}` : '';
  const late = deal.late ? ', late' : '';
  return `${deal.name}, ${deal.organization.name}, ${money(deal.value_cents)}, closes ${formatDate(deal.close_date)}${late}${contact}`;
}
