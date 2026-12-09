import { money, moneyShort } from '../lib/format';

export function Money({
  cents,
  short = false,
  className,
}: {
  cents: number;
  short?: boolean;
  className?: string;
}) {
  return (
    <span className={['mono', className].filter(Boolean).join(' ')}>
      {short ? moneyShort(cents) : money(cents)}
    </span>
  );
}
