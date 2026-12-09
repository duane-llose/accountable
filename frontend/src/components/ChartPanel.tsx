import { useId, useState, type ReactNode } from 'react';

type Props = {
  title: string;
  note?: ReactNode;
  className?: string;
  /** The chart itself. */
  children: ReactNode;
  /** The same figures as a table, for "View as table" (R40). */
  table: ReactNode;
};

export function ChartPanel({ title, note, className, children, table }: Props) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <section
      className={['panel', 'chart-panel', className].filter(Boolean).join(' ')}
      aria-labelledby={id}
    >
      <div className="panel-head">
        <h2 className="panel-title" id={id}>
          {title}
        </h2>
        <div className="panel-head-side">
          {note ? <span className="panel-note">{note}</span> : null}
          <button
            type="button"
            className="link-btn"
            aria-pressed={asTable}
            onClick={() => setAsTable((v) => !v)}
          >
            {asTable ? 'View as chart' : 'View as table'}
          </button>
        </div>
      </div>
      {asTable ? <div className="chart-table">{table}</div> : children}
    </section>
  );
}
