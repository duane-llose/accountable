import { Link } from 'react-router';
import { PageHeader } from '../../components/PageHeader';

/** Any address the app doesn't have. */
export function NotFoundPage() {
  return (
    <>
      <PageHeader
        title="Page not found"
        subtitle="The address may be mistyped, or the page may have moved."
      />
      <div className="error-state panel">
        <p className="muted">
          Everything in Accountable starts from the dashboard or the sections on the left.
        </p>
        <Link className="btn btn-secondary" to="/">
          Go to the dashboard
        </Link>
      </div>
    </>
  );
}
