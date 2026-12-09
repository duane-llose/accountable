/** The dark tooltip with exact figures shown on hover over any chart (R40). */
export function ChartTip({
  title,
  value,
  detail,
}: {
  title: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="chart-tip" role="status">
      <div className="chart-tip-title">{title}</div>
      <div className="chart-tip-value">{value}</div>
      {detail ? <div className="chart-tip-detail">{detail}</div> : null}
    </div>
  );
}
