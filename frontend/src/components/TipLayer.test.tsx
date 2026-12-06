import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IconButton } from './IconButton';
import { TipLayer } from './TipLayer';
import { Pencil, Trash2 } from 'lucide-react';

function setup() {
  render(
    <>
      <IconButton label="Edit Acme" icon={Pencil} />
      <IconButton label="Delete Acme" icon={Trash2} />
      <p>Elsewhere</p>
      <TipLayer delay={300} />
    </>,
  );
  return {
    edit: screen.getByRole('button', { name: 'Edit Acme' }),
    remove: screen.getByRole('button', { name: 'Delete Acme' }),
  };
}

const tip = () => document.querySelector('.tip-layer');

describe('TipLayer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows an icon button label after a short hover, and hides it on leave', () => {
    const { edit } = setup();
    fireEvent.pointerOver(edit, { pointerType: 'mouse' });
    expect(tip()).toBeNull();
    act(() => vi.advanceTimersByTime(300));
    expect(tip()).toHaveTextContent('Edit Acme');
    // The button keeps its accessible name; the tip is hidden from screen readers.
    expect(tip()).toHaveAttribute('aria-hidden', 'true');

    fireEvent.pointerOver(screen.getByText('Elsewhere'), { pointerType: 'mouse' });
    expect(tip()).toBeNull();
  });

  it('moves straight to the next button once a tip is showing', () => {
    const { edit, remove } = setup();
    fireEvent.pointerOver(edit, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(300));
    fireEvent.pointerOver(remove, { pointerType: 'mouse' });
    expect(tip()).toHaveTextContent('Delete Acme');
  });

  it('hides on press and Escape, and ignores touch', () => {
    const { edit } = setup();
    fireEvent.pointerOver(edit, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(300));
    fireEvent.pointerDown(edit);
    expect(tip()).toBeNull();

    fireEvent.pointerOver(document.body, { pointerType: 'mouse' });
    fireEvent.pointerOver(edit, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(300));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(tip()).toBeNull();

    fireEvent.pointerOver(document.body, { pointerType: 'touch' });
    fireEvent.pointerOver(edit, { pointerType: 'touch' });
    act(() => vi.advanceTimersByTime(300));
    expect(tip()).toBeNull();
  });
});
