import { useState } from 'react';
import type { FunnelStep } from '../../api/types';
import { ChartPanel } from '../../components/ChartPanel';
import { count, formatDate, money, moneyShort, percent, plural } from '../../lib/format';
import { STAGE_CHART_COLOR } from '../../lib/stages';
import { ChartTip } from './ChartTip';

/** The value of deals that reached each stage, New through Won, as centred
 * bars that narrow toward Won (R37, concern 6). */
export function Funnel({ steps, since }: { steps: FunnelStep[]; since: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const top = Math.max(1, ...steps.map((s) => s.value_cents));
  const share = (s: FunnelStep) =>
    s.pct_of_previous === null ? 'Started' : `${percent(s.pct_of_previous)} of previous`;

  return (
    <ChartPanel
      title="Sales funnel"
      note="Deals created in the last 12 months"
      className="span-6"
      table={
        <table className="data-table compact" aria-label="Sales funnel">
          <thead>
            <tr>
              <th scope="col">Stage reached</th>
              <th scope="col" className="align-right">
                Deals
              </th>
              <th scope="col" className="align-right">
                Value (USD)
              </th>
              <th scope="col" className="align-right">
                Of previous
              </th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.stage}>
                <td>{s.label}</td>
                <td className="align-right">{count(s.count)}</td>
                <td className="align-right">{money(s.value_cents)}</td>
                <td className="align-right">
                  {s.pct_of_previous === null ? '' : `${s.pct_of_previous}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ol className="funnel" aria-label={`Sales funnel, deals created since ${formatDate(since)}`}>
        {steps.map((s) => (
          <li
            key={s.stage}
            className="funnel-row"
            aria-label={`${s.label}: ${plural(s.count, 'deal')}, ${money(s.value_cents)}, ${share(s)}`}
            onMouseEnter={() => setHover(s.stage)}
            onMouseLeave={() => setHover(null)}
          >
            <span className="funnel-name">{s.label}</span>
            <span className="funnel-bar">
              <span
                style={{
                  width: `${(s.value_cents / top) * 100}%`,
                  background: STAGE_CHART_COLOR[s.stage],
                }}
              />
              {hover === s.stage ? (
                <span className="funnel-tip">
                  <ChartTip
                    title={`Reached ${s.label}`}
                    value={`${money(s.value_cents)} · ${plural(s.count, 'deal')}`}
                    detail={
                      s.pct_of_previous === null
                        ? undefined
                        : `${s.pct_of_previous}% of the previous stage's value`
                    }
                  />
                </span>
              ) : null}
            </span>
            <span className="funnel-fig">
              <span className="mono">
                {moneyShort(s.value_cents)} · {count(s.count)}
              </span>
              <span className="funnel-share">{share(s)}</span>
            </span>
          </li>
        ))}
      </ol>
    </ChartPanel>
  );
}
