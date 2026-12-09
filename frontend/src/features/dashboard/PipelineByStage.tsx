import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Figure, StageFigure } from '../../api/types';
import { LateBadge } from '../../components/Badge';
import { ChartPanel } from '../../components/ChartPanel';
import { count, formatMonthName, money, moneyShort, parseDate, plural } from '../../lib/format';
import { STAGE_CHART_COLOR } from '../../lib/stages';
import { ChartTip } from './ChartTip';

type Props = { stages: StageFigure[]; late: Figure; closing: Figure; today: string };

/** The open pipeline as one bar split by stage, with a legend and the late
 * and closing-this-month figures (R36). Clicking a stage opens the pipeline. */
export function PipelineByStage({ stages, late, closing, today }: Props) {
  const navigate = useNavigate();
  const [hover, setHover] = useState<string | null>(null);
  const total = stages.reduce((sum, s) => sum + s.value_cents, 0);
  const shown = stages.filter((s) => s.value_cents > 0);
  const segments = shown.map((s, index) => {
    const start = shown.slice(0, index).reduce((sum, before) => sum + before.value_cents, 0);
    return { ...s, start: start / total, width: s.value_cents / total };
  });
  const hovered = segments.find((s) => s.stage === hover);

  return (
    <ChartPanel
      title="Open pipeline by stage"
      note={<span className="mono">{money(total)}</span>}
      className="span-6"
      table={
        <table className="data-table compact" aria-label="Open pipeline by stage">
          <thead>
            <tr>
              <th scope="col">Stage</th>
              <th scope="col" className="align-right">
                Deals
              </th>
              <th scope="col" className="align-right">
                Value (USD)
              </th>
              <th scope="col" className="align-right">
                Expected (USD)
              </th>
            </tr>
          </thead>
          <tbody>
            {stages.map((s) => (
              <tr key={s.stage}>
                <td>{s.label}</td>
                <td className="align-right">{count(s.count)}</td>
                <td className="align-right">{money(s.value_cents)}</td>
                <td className="align-right">{money(s.expected_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div className="seg-wrap">
        <ul className="seg" aria-label="Open pipeline by stage">
          {segments.map((s) => (
            <li key={s.stage} className="seg-item" style={{ flexGrow: s.value_cents }}>
              <button
                type="button"
                className="seg-part"
                style={{ background: STAGE_CHART_COLOR[s.stage] }}
                aria-label={`${s.label}: ${plural(s.count, 'deal')}, ${money(s.value_cents)}, expected ${money(s.expected_cents)}. Open the pipeline.`}
                onMouseEnter={() => setHover(s.stage)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(s.stage)}
                onBlur={() => setHover(null)}
                onClick={() => navigate('/pipeline')}
              />
            </li>
          ))}
        </ul>
        {hovered ? (
          <div
            className="seg-tip"
            style={{ left: `${(hovered.start + hovered.width / 2) * 100}%` }}
          >
            <ChartTip
              title={hovered.label}
              value={`${money(hovered.value_cents)} · ${plural(hovered.count, 'deal')}`}
              detail={`Expected ${money(hovered.expected_cents)} · ${Math.round(hovered.width * 100)}% of the pipeline`}
            />
          </div>
        ) : null}
      </div>
      <ul className="seg-legend">
        {stages.map((s) => (
          <li key={s.stage}>
            <Link to="/pipeline" className="seg-key">
              <span
                className="swatch"
                style={{ background: STAGE_CHART_COLOR[s.stage] }}
                aria-hidden="true"
              />
              {s.label} <span className="muted mono seg-count">{count(s.count)}</span>
            </Link>
            <div className="seg-value mono">{moneyShort(s.value_cents)}</div>
            <div className="seg-expected">
              Expected <span className="mono">{moneyShort(s.expected_cents)}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="seg-foot">
        <div data-testid="late-figure">
          <span>
            <LateBadge /> {plural(late.count, 'open deal')}
          </span>
          <b className="mono">{money(late.value_cents)}</b>
        </div>
        <div data-testid="closing-figure">
          <span>Closing in {formatMonthName(parseDate(today))}</span>
          <b className="mono">{money(closing.value_cents)}</b>
        </div>
      </div>
    </ChartPanel>
  );
}
