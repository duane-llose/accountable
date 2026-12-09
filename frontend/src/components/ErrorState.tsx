import { RotateCw } from 'lucide-react';
import { Link } from 'react-router';
import { ApiError } from '../api/client';
import { Button } from './Button';

type Props = {
  error: unknown;
  /** What failed to load, such as "the deal". */
  what?: string;
  /** Where "not found" links back to. */
  back?: { to: string; label: string };
  onRetry?: () => void;
};

/** "Not found" with a link back to the table, or "couldn't load" with Retry. */
export function ErrorState({ error, what = 'this page', back, onRetry }: Props) {
  if (error instanceof ApiError && error.isNotFound) {
    return (
      <div className="error-state panel" role="alert">
        <h2 className="panel-title">{error.message}</h2>
        <p className="muted">It may have been deleted.</p>
        {back ? (
          <Link className="btn btn-secondary" to={back.to}>
            {back.label}
          </Link>
        ) : null}
      </div>
    );
  }
  const network = error instanceof ApiError && error.isNetwork;
  return (
    <div className="error-state panel" role="alert">
      <h2 className="panel-title">Couldn&apos;t load {what}.</h2>
      <p className="muted">
        {network ? (error as ApiError).message : 'Something went wrong. Try again.'}
      </p>
      {onRetry ? (
        <Button icon={RotateCw} onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
