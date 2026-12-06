import { RotateCw } from 'lucide-react';
import { Button } from '../../components/Button';

/** Shown in place of the app if a page fails to draw, instead of React
 * Router's developer page. */
export function RouteError() {
  return (
    <main className="route-error">
      <div className="error-state panel" role="alert">
        <h1 className="panel-title">Something went wrong</h1>
        <p className="muted">The page couldn&apos;t be shown. Reloading usually fixes it.</p>
        <Button icon={RotateCw} onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    </main>
  );
}
