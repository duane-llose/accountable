import { ChevronLeft, Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { PanelSkeleton } from '../../components/Skeleton';
import './RecordPage.css';

type HeaderProps = {
  back: { to: string; label: string };
  title: ReactNode;
  /** Short facts under the title, separated by dots. */
  facts: ReactNode[];
  onEdit: () => void;
  onDelete: () => void;
  extraActions?: ReactNode;
  children?: ReactNode;
};

/** The panel across the top of a record page (R18). */
export function RecordHeader({
  back,
  title,
  facts,
  onEdit,
  onDelete,
  extraActions,
  children,
}: HeaderProps) {
  return (
    <header className="panel record-header">
      <Link className="record-back" to={back.to}>
        <ChevronLeft size={14} aria-hidden="true" />
        {back.label}
      </Link>
      <div className="record-header-row">
        <div className="record-header-text">
          <h1 className="page-title">{title}</h1>
          <ul className="record-facts">
            {facts.filter(Boolean).map((fact, i) => (
              <li key={i}>{fact}</li>
            ))}
          </ul>
        </div>
        <div className="page-actions">
          {extraActions}
          <Button icon={Pencil} onClick={onEdit}>
            Edit
          </Button>
          <Button variant="destructive" icon={Trash2} onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>
      {children}
    </header>
  );
}

/** Two columns: details and linked records (5/12), the timeline (7/12). */
export function RecordLayout({ side, timeline }: { side: ReactNode; timeline: ReactNode }) {
  return (
    <div className="record-layout">
      <div className="record-side">{side}</div>
      <div className="record-main">{timeline}</div>
    </div>
  );
}

/** Label and value pairs. Empty values show a muted dash. */
export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="detail-list">
      {items.map(([label, value]) => (
        <div key={label} className="detail-row">
          <dt>{label}</dt>
          <dd>
            {value === null || value === undefined || value === '' ? (
              <span className="muted">None</span>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A short list of linked records, or a muted line when there are none. */
export function LinkedList({
  label,
  empty,
  children,
}: {
  label: string;
  empty: string;
  children: ReactNode[];
}) {
  if (children.length === 0) return <p className="muted linked-empty">{empty}</p>;
  return (
    <ul className="linked-list" aria-label={label}>
      {children}
    </ul>
  );
}

export function RecordSkeleton() {
  return (
    <>
      <div className="record-header-skeleton">
        <PanelSkeleton lines={2} height={120} />
      </div>
      <div className="record-layout">
        <PanelSkeleton lines={5} />
        <PanelSkeleton lines={6} />
      </div>
    </>
  );
}
