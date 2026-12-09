import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthPoint } from '../../api/types';
import { ChartPanel } from '../../components/ChartPanel';
import { count, formatMonth, formatMonthYear } from '../../lib/format';
import { cssVar } from '../../lib/cssVar';
import { niceTicks } from '../../lib/niceTicks';
import { ChartTip } from './ChartTip';

type Row = { month: string; label: string; count: number; partial: boolean; tag: string | null };

/** Deals won by month (R35): this month's bar is lighter, and the highest
 * months and this month carry their counts. */
export function DealsWonChart({ months }: { months: MonthPoint[] }) {
  const rows = useMemo<Row[]>(() => {
    const finished = months.filter((m) => !m.partial);
    const highest = Math.max(0, ...finished.map((m) => m.won_count));
    // Label the highest months, unless so many tie that every bar would
    // carry a number; the tooltip and the table still give each one.
    const ties = finished.filter((m) => m.won_count === highest).length;
    const labelHighest = highest > 0 && ties <= 3;
    return months.map((m) => ({
      month: m.month,
      label: formatMonth(m.month),
      count: m.won_count,
      partial: m.partial,
      tag: m.partial || (labelHighest && m.won_count === highest) ? String(m.won_count) : null,
    }));
  }, [months]);
  const full = cssVar('--chart-deals', '#05a57b');
  const partial = cssVar('--chart-deals-partial', '#9ee3cf');
  const grid = cssVar('--chart-grid', '#e1e8ea');
  const muted = cssVar('--ink-muted', '#4f6e78');
  const ink = cssVar('--ink', '#073b4c');
  const sunken = cssVar('--sunken', '#eef3f4');
  const axis = { fontSize: 11, fontFamily: 'var(--mono)', fill: muted };
  const yTicks = niceTicks(Math.max(4, ...rows.map((r) => r.count))).filter((t) =>
    Number.isInteger(t),
  );

  return (
    <ChartPanel
      title="Deals won by month"
      note="Count"
      className="span-4"
      table={
        <table className="data-table compact" aria-label="Deals won by month">
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col" className="align-right">
                Deals won
              </th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}>
                <td>
                  {formatMonthYear(m.month)}
                  {m.partial ? <span className="muted"> (so far)</span> : null}
                </td>
                <td className="align-right">{count(m.won_count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div
        className="chart-box"
        style={{ height: 260 }}
        role="img"
        aria-label={`Deals won by month, last 12 months. ${rows.map((r) => `${formatMonthYear(r.month)}: ${r.count}`).join(', ')}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            margin={{ top: 24, right: 4, bottom: 0, left: -12 }}
            barCategoryGap="22%"
          >
            <CartesianGrid vertical={false} stroke={grid} />
            <XAxis
              dataKey="label"
              tick={axis}
              tickLine={false}
              axisLine={false}
              interval={0}
              tickMargin={8}
            />
            <YAxis
              tick={axis}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              width={36}
              ticks={yTicks}
              domain={[0, yTicks[yTicks.length - 1]]}
            />
            <Tooltip
              cursor={{ fill: sunken }}
              content={({ active, payload }) => {
                const row = active ? (payload?.[0]?.payload as Row | undefined) : undefined;
                if (!row) return null;
                return (
                  <ChartTip
                    title={`${formatMonthYear(row.month)}${row.partial ? ', so far' : ''}`}
                    value={row.count === 1 ? '1 deal won' : `${count(row.count)} deals won`}
                  />
                );
              }}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {rows.map((r) => (
                <Cell key={r.month} fill={r.partial ? partial : full} />
              ))}
              <LabelList
                dataKey="tag"
                position="top"
                fill={ink}
                fontSize={11}
                fontWeight={600}
                fontFamily="var(--mono)"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}
