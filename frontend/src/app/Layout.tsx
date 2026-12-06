import { Outlet, useLocation } from 'react-router';
import { PageErrorBoundary } from '../components/PageErrorBoundary';
import { Sidebar } from './Sidebar';

export function Layout() {
  const location = useLocation();
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <div className="main-inner">
          <PageErrorBoundary key={location.pathname}>
            <Outlet />
          </PageErrorBoundary>
        </div>
      </main>
    </div>
  );
}
