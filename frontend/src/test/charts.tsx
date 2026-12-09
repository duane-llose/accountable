import { fireEvent } from '@testing-library/react';
import { cloneElement, type ReactElement } from 'react';

/** jsdom lays nothing out, so ResponsiveContainer measures zero and draws
 * nothing. Tests swap it for a fixed size so the chart really renders. */
export async function fixedSizeRecharts(importOriginal: () => Promise<typeof import('recharts')>) {
  const recharts = await importOriginal();
  return {
    ...recharts,
    ResponsiveContainer: ({
      children,
    }: {
      children: ReactElement<{ width?: number; height?: number }>;
    }) => cloneElement(children, { width: 600, height: 260 }),
  };
}

/** Moves the pointer over the chart at `x`, which shows its tooltip. */
export function hoverChart(container: HTMLElement, x: number) {
  const surface = container.querySelector('.recharts-wrapper') as HTMLElement;
  fireEvent.mouseMove(surface, { clientX: x, clientY: 120 });
}
