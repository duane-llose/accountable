import type { HTMLAttributes, ReactNode } from 'react';

type Props = HTMLAttributes<HTMLElement> & {
  title?: ReactNode;
  note?: ReactNode;
  actions?: ReactNode;
  as?: 'section' | 'div';
};

export function Panel({
  title,
  note,
  actions,
  as: Tag = 'section',
  className,
  children,
  ...rest
}: Props) {
  return (
    <Tag className={['panel', className].filter(Boolean).join(' ')} {...rest}>
      {title || note || actions ? (
        <div className="panel-head">
          {title ? <h2 className="panel-title">{title}</h2> : <span />}
          <div className="panel-head-side">
            {note ? <span className="panel-note">{note}</span> : null}
            {actions}
          </div>
        </div>
      ) : null}
      {children}
    </Tag>
  );
}
