import type { LucideIcon } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon: LucideIcon;
  tone?: 'default' | 'danger';
};

/** A small icon button. Its label is its accessible name and its tooltip,
 * which the shared TipLayer shows. */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton(
  { label, icon: Icon, tone = 'default', className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      data-tip={label}
      className={['icon-btn', tone === 'danger' ? 'icon-btn-danger' : '', className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
});
