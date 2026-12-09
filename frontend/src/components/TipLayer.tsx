import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Tip = { text: string; x: number; y: number; below: boolean };

const GAP = 6;
const EDGE = 8;

/** The element under an event that asks for a tooltip, if any. */
function tipTarget(event: Event): HTMLElement | null {
  return event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip]') : null;
}

/**
 * One tooltip for every element with a `data-tip` attribute. A table page has
 * a hundred icon buttons, and one shared layer costs far less than a tooltip
 * component on each. It shows after a short wait on hover (at once if another
 * tip is already showing), at once on keyboard focus, and hides on leave,
 * blur, press, scroll and Escape. The text repeats the element's accessible
 * name, so screen readers skip the tooltip itself.
 */
export function TipLayer({ delay = 300 }: { delay?: number }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer: number | undefined;
    let current: HTMLElement | null = null;
    let showing = false;

    const place = (el: HTMLElement) => {
      if (current !== el || !el.isConnected) return;
      const r = el.getBoundingClientRect();
      const below = r.top < 40;
      showing = true;
      setTip({
        text: el.dataset.tip ?? '',
        x: r.left + r.width / 2,
        y: below ? r.bottom + GAP : r.top - GAP,
        below,
      });
    };
    const show = (el: HTMLElement, wait: number) => {
      window.clearTimeout(timer);
      current = el;
      if (wait === 0) place(el);
      else timer = window.setTimeout(() => place(el), wait);
    };
    const hide = () => {
      window.clearTimeout(timer);
      current = null;
      if (showing) {
        showing = false;
        setTip(null);
      }
    };

    const onOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const el = tipTarget(event);
      if (el === current) return;
      if (el) show(el, showing ? 0 : delay);
      else hide();
    };
    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget) hide();
    };
    const onFocus = (event: FocusEvent) => {
      const el = tipTarget(event);
      if (el && el.matches(':focus-visible')) show(el, 0);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    // The element can go while its tip shows: a row deleted, a page left.
    const check = window.setInterval(() => {
      if (current && !current.isConnected) hide();
    }, 250);

    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', hide);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', hide, true);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(check);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', hide, true);
    };
  }, [delay]);

  // Centre it on the element, kept inside the window.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !tip) return;
    const width = el.offsetWidth;
    const left = Math.min(Math.max(tip.x - width / 2, EDGE), window.innerWidth - width - EDGE);
    el.style.left = `${left}px`;
    el.style.top = tip.below ? `${tip.y}px` : `${tip.y - el.offsetHeight}px`;
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div ref={box} className="tooltip tip-layer" aria-hidden="true">
      {tip.text}
    </div>,
    document.body,
  );
}
