import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type Announcements,
  type Collision,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Pipeline, StageKey } from '../../api/types';
import { findCard } from '../../lib/pipelineMove';
import { STAGE_LABEL } from '../../lib/stages';
import { DealForm } from '../deals/DealForm';
import { Column } from './Column';
import { DealCard } from './DealCard';
import { usePipelineMove } from './usePipelineMove';

type Slot = { stage: StageKey; index: number };

const POINTER_OPTIONS = { activationConstraint: { distance: 6 } };
const KEYBOARD_CODES = { start: ['Space'], cancel: ['Escape'], end: ['Space'] };

const STAGE_ORDER: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

/** The cards of a column on screen, leaving out the one being dragged. */
function cardElements(stage: StageKey, activeId: number): HTMLElement[] {
  const column = document.querySelector(`[data-column="${stage}"]`);
  if (!column) return [];
  return [...column.querySelectorAll<HTMLElement>('[data-deal-id]')].filter(
    (el) => Number(el.dataset.dealId) !== activeId,
  );
}

/** The column under the pointer; outside every column (above or below one,
 * or in a gap), the column nearest it across the board. Only columns are drop
 * targets: the place within one comes from the cards' midpoints. */
const collision: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  if (within.length) return within;
  const { pointerCoordinates, collisionRect, droppableContainers, droppableRects } = args;
  const x = pointerCoordinates?.x ?? collisionRect.left + collisionRect.width / 2;
  let nearest: Collision | null = null;
  for (const container of droppableContainers) {
    const rect = droppableRects.get(container.id);
    if (!rect) continue;
    const distance = x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
    if (!nearest || distance < (nearest.data?.value as number)) {
      nearest = { id: container.id, data: { droppableContainer: container, value: distance } };
    }
  }
  return nearest ? [nearest] : [];
};

/** Screen reader messages. They read the refs when dnd-kit announces, which
 * can be before the render for the same move. */
function useAnnouncements(
  boardRef: RefObject<Pipeline>,
  slotRef: RefObject<Slot | null>,
  droppedRef: RefObject<Slot | null>,
): Announcements {
  return useMemo(() => {
    const name = (id: string | number) =>
      typeof id === 'number'
        ? (findCard(boardRef.current, id)?.card.name ?? 'The deal')
        : 'The deal';
    const where = (s: Slot | null) =>
      s ? `${STAGE_LABEL[s.stage]}, place ${s.index + 1}` : 'its place';
    return {
      onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
      onDragMove: ({ active }) => `${name(active.id)} is over ${where(slotRef.current)}.`,
      onDragOver: ({ active }) => `${name(active.id)} is over ${where(slotRef.current)}.`,
      onDragEnd: ({ active }) => `${name(active.id)} dropped in ${where(droppedRef.current)}.`,
      onDragCancel: ({ active }) =>
        `Moving ${name(active.id)} was cancelled. It's back where it was.`,
    };
  }, [boardRef, slotRef, droppedRef]);
}

/** The six columns with drag and drop, by pointer or keyboard (R29, R31). */
export function Board({ board }: { board: Pipeline }) {
  const { move } = usePipelineMove();
  const [activeId, setActiveId] = useState<number | null>(null);
  const [slot, setSlotState] = useState<Slot | null>(null);
  const [addStage, setAddStage] = useState<StageKey | null>(null);
  const slotRef = useRef<Slot | null>(null);
  // The drop target outlives the drag, for the drop announcement.
  const droppedRef = useRef<Slot | null>(null);
  const boardRef = useRef(board);
  const announcements = useAnnouncements(boardRef, slotRef, droppedRef);

  useLayoutEffect(() => {
    boardRef.current = board;
  }, [board]);

  const setSlot = useCallback((next: Slot | null) => {
    const current = slotRef.current;
    if (current?.stage === next?.stage && current?.index === next?.index) return;
    slotRef.current = next;
    setSlotState(next);
  }, []);

  /** Arrow keys move the drop place: up and down within a column, left and
   * right to the next column at the same height. Returns where to draw the
   * dragged card. */
  const keyboardCoordinates: KeyboardCoordinateGetter = useCallback(
    (event, { active }) => {
      const current = slotRef.current;
      if (!current) return undefined;
      const activeId = Number(active);
      let { stage, index } = current;
      const column = STAGE_ORDER.indexOf(stage);
      switch (event.code) {
        case 'ArrowDown':
          index += 1;
          break;
        case 'ArrowUp':
          index -= 1;
          break;
        case 'ArrowRight':
          stage = STAGE_ORDER[Math.min(column + 1, STAGE_ORDER.length - 1)];
          break;
        case 'ArrowLeft':
          stage = STAGE_ORDER[Math.max(column - 1, 0)];
          break;
        default:
          return undefined;
      }
      event.preventDefault();
      const cards = cardElements(stage, activeId);
      index = Math.max(0, Math.min(index, cards.length));
      setSlot({ stage, index });

      const list = document.querySelector(`[data-column="${stage}"]`)?.getBoundingClientRect();
      if (!list) return undefined;
      const below = cards[index]?.getBoundingClientRect();
      const above = cards[index - 1]?.getBoundingClientRect();
      // Just under the drop line and a little to the right, so the line
      // stays visible above the lifted card.
      const y = below ? below.top + 6 : above ? above.bottom + 12 : list.top + 8;
      return { x: list.left + 6, y };
    },
    [setSlot],
  );

  // Stable options, so the sensors (and every card's listeners) stay the same
  // from one render to the next.
  const keyboardOptions = useMemo(
    () => ({ coordinateGetter: keyboardCoordinates, keyboardCodes: KEYBOARD_CODES }),
    [keyboardCoordinates],
  );
  const sensors = useSensors(
    useSensor(PointerSensor, POINTER_OPTIONS),
    useSensor(KeyboardSensor, keyboardOptions),
  );

  const clear = () => {
    setActiveId(null);
    setSlot(null);
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    const at = findCard(boardRef.current, Number(active.id));
    if (!at) return;
    setActiveId(at.card.id);
    setSlot({ stage: at.stage, index: at.index });
  };

  // Pointer drags: the place under the dragged card, by the cards' midpoints.
  const onDragMove = ({ active, over, activatorEvent }: DragMoveEvent) => {
    if (activatorEvent instanceof KeyboardEvent) return;
    if (!over) return;
    const stage = (over.data.current?.stage ?? null) as StageKey | null;
    const rect = active.rect.current.translated;
    if (!stage || !rect) return;
    const middle = rect.top + rect.height / 2;
    const index = cardElements(stage, Number(active.id)).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2 < middle;
    }).length;
    setSlot({ stage, index });
  };

  const onDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
    const target = slotRef.current;
    droppedRef.current = target;
    clear();
    const keyboard = activatorEvent instanceof KeyboardEvent;
    if (!target || (!keyboard && !over)) return;
    move({ dealId: Number(active.id), toStage: target.stage, index: target.index });
  };

  const activeAt = activeId === null ? null : findCard(board, activeId);
  const active = activeAt?.card;

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onDragCancel={clear}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              'Press Enter to open the deal. To move it, press Space, use the arrow keys to choose a column and a place, then press Space to drop it or Escape to cancel.',
          },
        }}
      >
        <div className="board" role="group" aria-label="Pipeline board">
          {board.columns.map((column) => (
            <Column
              key={column.stage}
              column={column}
              closedWindowDays={board.closed_window_days}
              activeId={activeAt?.stage === column.stage ? activeId : null}
              dropIndex={slot?.stage === column.stage ? slot.index : null}
              onAdd={setAddStage}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {active ? <DealCard deal={active} state="overlay" /> : null}
        </DragOverlay>
      </DndContext>
      <DealForm
        open={addStage !== null}
        initial={{ stage: addStage ?? 'new' }}
        onClose={() => setAddStage(null)}
      />
    </>
  );
}
