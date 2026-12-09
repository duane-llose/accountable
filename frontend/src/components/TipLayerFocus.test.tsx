import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pencil } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IconButton } from './IconButton';
import { TipLayer } from './TipLayer';

const tip = () => document.querySelector<HTMLElement>('.tip-layer');

afterEach(() => vi.restoreAllMocks());

describe('TipLayer', () => {
  it('shows at once when a button is reached with the keyboard, and hides on blur', async () => {
    render(
      <>
        <IconButton label="Edit Acme" icon={Pencil} />
        <TipLayer />
      </>,
    );
    await userEvent.tab();
    expect(tip()).toHaveTextContent('Edit Acme');
    await userEvent.tab();
    expect(tip()).toBeNull();
  });

  it('hides when the pointer leaves the window', () => {
    vi.useFakeTimers();
    render(
      <>
        <IconButton label="Edit Acme" icon={Pencil} />
        <TipLayer delay={0} />
      </>,
    );
    const button = screen.getByRole('button', { name: 'Edit Acme' });
    fireEvent.pointerOver(button, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(0));
    expect(tip()).toHaveTextContent('Edit Acme');
    fireEvent.pointerOut(button, { relatedTarget: null });
    expect(tip()).toBeNull();
  });

  it('hides when its button goes away, such as a deleted row', () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <>
        <IconButton label="Delete Acme" icon={Pencil} />
        <TipLayer delay={10} />
      </>,
    );
    fireEvent.pointerOver(screen.getByRole('button'), { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(10));
    expect(tip()).toHaveTextContent('Delete Acme');
    rerender(<TipLayer delay={10} />);
    act(() => vi.advanceTimersByTime(250));
    expect(tip()).toBeNull();
  });

  it('sits above a button lower down the page, and below one at the top', () => {
    vi.useFakeTimers();
    render(
      <>
        <IconButton label="Low" icon={Pencil} />
        <IconButton label="High" icon={Pencil} />
        <TipLayer delay={0} />
      </>,
    );
    const low = screen.getByRole('button', { name: 'Low' });
    const high = screen.getByRole('button', { name: 'High' });
    vi.spyOn(low, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 300, 20, 20));
    vi.spyOn(high, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 10, 20, 20));

    fireEvent.pointerOver(low, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(0));
    expect(parseFloat(tip()!.style.top)).toBeLessThan(300);

    fireEvent.pointerOver(high, { pointerType: 'mouse' });
    expect(parseFloat(tip()!.style.top)).toBeGreaterThan(30);
  });
});
