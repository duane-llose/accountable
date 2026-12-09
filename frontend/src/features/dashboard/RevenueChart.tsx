import { useMemo } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthPoint } from '../../api/types';
import { ChartPanel } from '../../components/ChartPanel';
import { count, formatMonth, formatMonthYear, money, moneyShort } from '../../lib/format';
import { cssVar } from '../../lib/cssVar';
import { niceTicks } from '../../lib/niceTicks';
import { ChartTip } from './ChartTip';

type Row = {
  month: string;
  label: string;
  value: number;
  count: number;
  partial: boolean;
  /** The finished months, drawn solid with the fill under them. */
  solid: number | null;
  /** The last finished month to this month, drawn dashed. */
  dashed: number | null;
  /** Text above the point, for the highest month and this month. */
  tag: string | null;
};

export function toRows(months: MonthPoint[]): Row[] {
  const finished = months.filter((m) => !m.partial);
  const highest = finished.reduce<MonthPoint | null>(
    (best, m) => (!best || m.won_value_cents > best.won_value_cents ? m : best),
    null,
  );
  return months.map((m, i) => {
    const nextPartial = months[i + 1]?.partial ?? false;
    let tag: string | null = null;
    if (m.partial) tag = `${moneyShort(m.won_value_cents)} so far`;
    else if (highest && m.month === highest.month && m.won_value_cents > 0)
      tag = moneyShort(m.won_value_cents);
    return {
      month: m.month,
      label: formatMonth(m.month),
      value: m.won_value_cents / 100,
      count: m.won_count,
      partial: m.partial,
      solid: m.partial ? null : m.won_value_cents / 100,
      dashed: m.partial || nextPartial ? m.won_value_cents / 100 : null,
      tag,
    };
  });
}

/** Revenue won by month, the last 12 months (R34). */
export function RevenueChart({ months }: { months: MonthPoint[] }) {
  const rows = useMemo(() => toRows(months), [months]);
  const color = cssVar('--chart-revenue', '#118ab2');
  const grid = cssVar('--chart-grid', '#e1e8ea');
  const muted = cssVar('--ink-muted', '#4f6e78');
  const ink = cssVar('--ink', '#073b4c');
  const panel = cssVar('--panel', '#ffffff');
  const axis = { fontSize: 11, fontFamily: 'var(--mono)', fill: muted };
  const ticks = niceTicks(Math.max(...rows.map((r) => r.value)));

  return (
    <ChartPanel
      title="Revenue won by month"
      note="Last 12 months · USD"
      className="span-8"
      table={
        <table className="data-table compact" aria-label="Revenue won by month">
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col" className="align-right">
                Revenue won (USD)
              </th>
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
                <td className="align-right">{money(m.won_value_cents)}</td>
                <td className="align-right">{count(m.won_count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div className="chart-box" style={{ height: 260 }} role="img" aria-label={summary(rows)}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 24, right: 16, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={color} stopOpacity={0.16} />
                <stop offset="1" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={grid} />
            <XAxis
              dataKey="label"
              tick={axis}
              tickLine={false}
              axisLine={false}
              interval={0}
              tickMargin={8}
              padding={{ left: 24, right: 24 }}
            />
            <YAxis
              tick={axis}
              tickLine={false}
              axisLine={false}
              width={52}
              ticks={ticks}
              domain={[0, ticks[ticks.length - 1]]}
              tickFormatter={(v: number) => moneyShort(v * 100)}
            />
            <Tooltip
              cursor={{ stroke: muted, strokeDasharray: '2 3' }}
              content={({ active, payload }) => {
                const row = active ? (payload?.[0]?.payload as Row | undefined) : undefined;
                if (!row) return null;
                return (
                  <ChartTip
                    title={`${formatMonthYear(row.month)}${row.partial ? ', so far' : ''}`}
                    value={`${money(row.value * 100)} · ${row.count === 1 ? '1 deal' : `${count(row.count)} deals`}`}
                  />
                );
              }}
            />
            <Area
              type="linear"
              dataKey="solid"
              stroke="none"
              fill="url(#revenue-fill)"
              isAnimationActive={false}
            />
            <Line
              type="linear"
              dataKey="solid"
              stroke={color}
              strokeWidth={2}
              dot={(props) => {
                // A dot on the labelled highest month, as on this month's point.
                const row = rows[props.index as number];
                if (!row?.tag || row.partial) return <g key={props.key} />;
                return (
                  <circle
                    key={props.key}
                    cx={props.cx}
                    cy={props.cy}
                    r={4.5}
                    fill={color}
                    stroke={panel}
                    strokeWidth={2}
                  />
                );
              }}
              activeDot={{ r: 4.5, fill: color, stroke: panel, strokeWidth: 2 }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="tag"
                content={(props) => <PointTag {...props} rows={rows} ink={ink} solid />}
              />
            </Line>
            <Line
              type="linear"
              dataKey="dashed"
              stroke={color}
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={(props) => {
                const row = rows[props.index as number];
                if (!row?.partial) return <g key={props.key} />;
                return (
                  <circle
                    key={props.key}
                    cx={props.cx}
                    cy={props.cy}
                    r={4.5}
                    fill={color}
                    stroke={panel}
                    strokeWidth={2}
                  />
                );
              }}
              activeDot={{ r: 4.5, fill: color, stroke: panel, strokeWidth: 2 }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="tag"
                content={(props) => <PointTag {...props} rows={rows} ink={muted} />}
              />
            </Line>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}

type TagProps = {
  x?: unknown;
  y?: unknown;
  index?: number;
  value?: unknown;
  rows: Row[];
  ink: string;
  solid?: boolean;
};

/** The highest month's value above its point (on the solid line), and this
 * month's "so far" (on the dashed one). */
function PointTag({ x, y, index, value, rows, ink, solid = false }: TagProps) {
  const row = index === undefined ? undefined : rows[index];
  if (!row || !value || row.partial === solid) return null;
  const last = index === rows.length - 1;
  return (
    <text
      x={Number(x)}
      y={Number(y) - 12}
      textAnchor={last ? 'end' : 'middle'}
      fill={ink}
      fontSize={11}
      fontWeight={600}
      fontFamily="var(--mono)"
    >
      {String(value)}
    </text>
  );
}

function summary(rows: Row[]): string {
  const finished = rows.filter((r) => !r.partial);
  const best = finished.reduce<Row | null>((b, r) => (!b || r.value > b.value ? r : b), null);
  const current = rows.find((r) => r.partial);
  const parts = ['Revenue won by month, last 12 months.'];
  if (best) parts.push(`Highest: ${formatMonthYear(best.month)}, ${money(best.value * 100)}.`);
  if (current)
    parts.push(`${formatMonthYear(current.month)} so far: ${money(current.value * 100)}.`);
  return parts.join(' ');
}
