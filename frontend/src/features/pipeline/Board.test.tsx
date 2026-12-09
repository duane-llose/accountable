import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { META } from '../../test/meta';
import { mockApi, renderWithProviders } from '../../test/render';
import { boardDeal, boardOf } from '../../test/board';
import { PipelinePage } from './PipelinePage';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const BOARD = boardOf([
  boardDeal(1, 'new', { name: 'Fleet tracking' }),
  boardDeal(2, 'new', { name: 'Depot scanners' }),
  boardDeal(3, 'qualified', { name: 'Route planner' }),
]);

async function renderBoard() {
  const api = mockApi({
    'GET /meta': META,
    'GET /pipeline': BOARD,
    'POST /deals/1/move': boardDeal(1, 'qualified'),
  });
  renderWithProviders(<PipelinePage />);
  const card = await screen.findByRole('button', { name: /^Fleet tracking/ });
  const moves = () => api.calls.filter((c) => c.method === 'POST');
  return { card, moves };
}

const column = (label: string) => screen.getByRole('region', { name: `${label} column` });
const liveText = () =>
  [...document.querySelectorAll('[role="status"], [aria-live]')].map((el) => el.textContent);

describe('Board, by keyboard', () => {
  it('Space picks a card up, arrows choose the place, Space drops it there', async () => {
    const { card, moves } = await renderBoard();
    card.focus();
    await userEvent.keyboard('[Space]');
    await waitFor(() =>
      expect(liveText().join(' ')).toContain('Fleet tracking is over New, place 1.'),
    );

    await userEvent.keyboard('[ArrowDown]');
    await userEvent.keyboard('[Space]');

    await waitFor(() => expect(moves()).toHaveLength(1));
    expect(moves()[0].url.pathname).toBe('/api/deals/1/move');
    expect(moves()[0].body).toEqual({ stage: 'new', after_id: 2, before_id: null });
    await waitFor(() =>
      expect(liveText().join(' ')).toContain('Fleet tracking dropped in New, place 2.'),
    );
  });

  it('left and right move to the next column, at the same height', async () => {
    const { card, moves } = await renderBoard();
    card.focus();
    await userEvent.keyboard('[Space]');
    await userEvent.keyboard('[ArrowLeft]');
    await userEvent.keyboard('[ArrowRight]');
    await userEvent.keyboard('[ArrowUp]');
    await userEvent.keyboard('[Space]');

    await waitFor(() => expect(moves()).toHaveLength(1));
    expect(moves()[0].body).toEqual({ stage: 'qualified', after_id: null, before_id: 3 });
  });

  it('drops a card into an empty column, and stops at the last column', async () => {
    const { card, moves } = await renderBoard();
    card.focus();
    await userEvent.keyboard('[Space]');
    for (let i = 0; i < 6; i += 1) await userEvent.keyboard('[ArrowRight]');
    await userEvent.keyboard('[Space]');

    await waitFor(() => expect(moves()).toHaveLength(1));
    expect(moves()[0].body).toEqual({ stage: 'lost', after_id: null, before_id: null });
  });

  it('dropping a card where it was sends nothing', async () => {
    const { card, moves } = await renderBoard();
    card.focus();
    await userEvent.keyboard('[Space]');
    await userEvent.keyboard('[KeyA]');
    await userEvent.keyboard('[Space]');
    await waitFor(() => expect(liveText().join(' ')).toContain('Fleet tracking dropped'));
    expect(moves()).toHaveLength(0);
  });

  it('Escape cancels the move and leaves the card where it was', async () => {
    const { card, moves } = await renderBoard();
    card.focus();
    await userEvent.keyboard('[Space]');
    await userEvent.keyboard('[ArrowRight]');
    await userEvent.keyboard('[Escape]');
    await waitFor(() =>
      expect(liveText().join(' ')).toContain(
        "Moving Fleet tracking was cancelled. It's back where it was.",
      ),
    );
    expect(moves()).toHaveLength(0);
    expect(
      within(column('New')).getByRole('button', { name: /^Fleet tracking/ }),
    ).toBeInTheDocument();
  });
});

/** Lays the columns out side by side, 200 px wide, with cards 100 px tall, so
 * the pointer can be over a place on the board. */
function layOutBoard() {
  const order = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const el = this as HTMLElement;
    const list = el.closest<HTMLElement>('[data-column]');
    if (!list) return new DOMRect(0, 0, 0, 0);
    const left = order.indexOf(list.dataset.column!) * 220;
    if (el === list) return new DOMRect(left, 0, 200, 600);
    const cards = [...list.querySelectorAll('[data-deal-id]')];
    return new DOMRect(left, cards.indexOf(el) * 100, 200, 90);
  });
}

describe('Board, by pointer', () => {
  it('drags a card into another column', async () => {
    layOutBoard();
    const { card, moves } = await renderBoard();
    fireEvent.pointerDown(card, { button: 0, isPrimary: true, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { clientX: 30, clientY: 10 });
    fireEvent.pointerMove(document, { clientX: 240, clientY: 150 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    fireEvent.pointerMove(document, { clientX: 250, clientY: 160 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    fireEvent.pointerUp(document, { clientX: 250, clientY: 160 });

    await waitFor(() => expect(moves()).toHaveLength(1));
    expect(moves()[0].body).toMatchObject({ stage: 'qualified' });
  });

  it('drags a card below another in its own column', async () => {
    layOutBoard();
    const { card, moves } = await renderBoard();
    fireEvent.pointerDown(card, { button: 0, isPrimary: true, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { clientX: 10, clientY: 30 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    fireEvent.pointerMove(document, { clientX: 12, clientY: 180 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    fireEvent.pointerUp(document, { clientX: 12, clientY: 180 });

    await waitFor(() => expect(moves()).toHaveLength(1));
    expect(moves()[0].body).toEqual({ stage: 'new', after_id: 2, before_id: null });
  });

  it('a press without a drag opens nothing and moves nothing', async () => {
    layOutBoard();
    const { card, moves } = await renderBoard();
    fireEvent.pointerDown(card, { button: 0, isPrimary: true, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(document, { clientX: 10, clientY: 10 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(moves()).toHaveLength(0);
  });
});
