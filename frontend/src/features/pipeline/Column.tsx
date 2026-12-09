import { useDraggable, useDroppable } from '@dnd-kit/core';
import { memo, useCallback, useMemo } from 'react';
import { Plus } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Deal, PipelineColumn, StageKey } from '../../api/types';
import { StageBadge } from '../../components/Badge';
import { money, moneyShort, plural } from '../../lib/format';
import { DealCard, cardLabel } from './DealCard';

type Props = {
  column: PipelineColumn;
  closedWindowDays: number;
  activeId: number | null;
  /** Where the dragged card would land in this column, if it's over it. */
  dropIndex: number | null;
  onAdd: (stage: StageKey) => void;
};

/** One stage of the board, with its totals, cards and Add deal (R26, R30, R32).
 * Memoized, with the cards: while dragging, only the columns whose drop place
 * changes are drawn again. */
export const Column = memo(function Column({
  column,
  closedWindowDays,
  activeId,
  dropIndex,
  onAdd,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${column.stage}`,
    data: { stage: column.stage },
  });
  const { totals } = column;

  // The drop line is drawn by the card below it (or above it, at the end of
  // the column) rather than added as an element: adding elements while
  // dragging makes dnd-kit measure again and redraw every card on the board.
  const others = column.cards.filter((deal) => deal.id !== activeId);
  const lineBefore = dropIndex !== null && dropIndex < others.length ? others[dropIndex].id : null;
  const lineAfter =
    dropIndex !== null && dropIndex >= others.length && others.length
      ? others[others.length - 1].id
      : null;
  const emptyLine = dropIndex !== null && others.length === 0;

  return (
    <section
      className={['board-column', isOver || dropIndex !== null ? 'is-target' : ''].join(' ')}
      aria-label={`${column.label} column`}
      data-stage={column.stage}
    >
      <header className="board-column-head">
        <div className="board-column-title">
          <StageBadge stage={column.stage} />
          <span className="mono board-column-count" data-testid="column-count">
            {plural(totals.count, 'deal')}
          </span>
        </div>
        <div className="mono board-column-value" data-testid="column-value">
          {money(totals.value_cents)}
        </div>
        <div className="board-column-sub" data-testid="column-expected">
          {column.open ? (
            <>
              Expected <span className="mono">{moneyShort(totals.expected_cents)}</span>
            </>
          ) : column.stage === 'won' ? (
            'Closed value'
          ) : (
            'Not counted'
          )}
        </div>
        {column.open ? null : (
          <div className="board-column-note">
            Closed in the last {closedWindowDays} days ·{' '}
            <Link to={`/deals?state=${column.stage}`}>See all in Deals</Link>
          </div>
        )}
      </header>
      <div
        ref={setNodeRef}
        className="board-column-cards"
        data-column={column.stage}
        data-drop={emptyLine ? 'start' : undefined}
      >
        {column.cards.map((deal) => (
          <DraggableCard
            key={deal.id}
            deal={deal}
            placeholder={deal.id === activeId}
            drop={deal.id === lineBefore ? 'before' : deal.id === lineAfter ? 'after' : undefined}
          />
        ))}
      </div>
      <button type="button" className="board-add" onClick={() => onAdd(column.stage)}>
        <Plus size={14} aria-hidden="true" />
        Add deal
        <span className="sr-only"> in {column.label}</span>
      </button>
    </section>
  );
});

type CardProps = { deal: Deal; placeholder?: boolean; drop?: 'before' | 'after' };

const DraggableCard = memo(function DraggableCard({ deal, placeholder = false, drop }: CardProps) {
  const navigate = useNavigate();
  const drag = useDraggable({ id: deal.id, data: { stage: deal.stage } });
  const { onKeyDown: dragKeyDown, ...listeners } = drag.listeners ?? {};
  const { isDragging } = drag;
  const label = useMemo(() => cardLabel(deal), [deal]);

  const open = useCallback(() => navigate(`/deals/${deal.id}`), [navigate, deal.id]);
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' && !isDragging) {
        open();
        return;
      }
      dragKeyDown?.(event);
    },
    [isDragging, open, dragKeyDown],
  );

  return (
    <DealCard
      ref={drag.setNodeRef}
      deal={deal}
      state={placeholder ? 'placeholder' : 'idle'}
      data-drop={drop}
      {...drag.attributes}
      {...listeners}
      aria-roledescription="draggable deal"
      aria-label={label}
      onClick={open}
      onKeyDown={onKeyDown}
    />
  );
});
