import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useDashboard } from '../../api/hooks';
import { Button } from '../../components/Button';
import { ErrorState } from '../../components/ErrorState';
import { PageHeader } from '../../components/PageHeader';
import { PanelSkeleton } from '../../components/Skeleton';
import { formatLongDate, parseDate } from '../../lib/format';
import { LogActivityButton } from '../activities/LogActivityButton';
import { DealForm } from '../deals/DealForm';
import { DealsWonChart } from './DealsWonChart';
import { FollowUps } from './FollowUps';
import { Funnel } from './Funnel';
import { PipelineByStage } from './PipelineByStage';
import { RecentActivity } from './RecentActivity';
import { RevenueChart } from './RevenueChart';
import { Tiles } from './Tiles';
import './dashboard.css';

/** The dashboard (R33 to R40), on a 12-column grid in four rows. */
export function DashboardPage() {
  const dashboard = useDashboard();
  const [adding, setAdding] = useState(false);
  const today = dashboard.data ? parseDate(dashboard.data.today) : new Date();

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={formatLongDate(today)}
        actions={
          <>
            <LogActivityButton size="md" />
            <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
              Add deal
            </Button>
          </>
        }
      />
      {dashboard.isPending ? (
        <div className="dash-grid" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="span-3">
              <PanelSkeleton lines={2} />
            </div>
          ))}
          <div className="span-8">
            <PanelSkeleton lines={6} height={320} />
          </div>
          <div className="span-4">
            <PanelSkeleton lines={6} height={320} />
          </div>
        </div>
      ) : dashboard.isError ? (
        <ErrorState
          error={dashboard.error}
          what="the dashboard"
          onRetry={() => dashboard.refetch()}
        />
      ) : (
        <div className="dash-grid">
          <Tiles tiles={dashboard.data.tiles} />
          <RevenueChart months={dashboard.data.months} />
          <DealsWonChart months={dashboard.data.months} />
          <PipelineByStage
            stages={dashboard.data.pipeline_by_stage}
            late={dashboard.data.late}
            closing={dashboard.data.closing_this_month}
            today={dashboard.data.today}
          />
          <Funnel steps={dashboard.data.funnel} since={dashboard.data.funnel_since} />
          <FollowUps />
          <RecentActivity entries={dashboard.data.recent} />
        </div>
      )}
      <DealForm open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
