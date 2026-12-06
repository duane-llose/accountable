import { Plus } from 'lucide-react';
import { useState } from 'react';
import { usePipeline } from '../../api/hooks';
import { Button } from '../../components/Button';
import { ErrorState } from '../../components/ErrorState';
import { PageHeader } from '../../components/PageHeader';
import { PanelSkeleton, Skeleton } from '../../components/Skeleton';
import { DealForm } from '../deals/DealForm';
import { Board } from './Board';
import { OpenTotals } from './OpenTotals';
import './pipeline.css';

export function PipelinePage() {
  const pipeline = usePipeline();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle="Drag a card to change its stage or its place in a column"
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
            Add deal
          </Button>
        }
      />
      {pipeline.isPending ? (
        <>
          <PanelSkeleton lines={1} />
          <div className="board" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="board-column">
                <Skeleton width="60%" />
                <Skeleton height={88} />
                <Skeleton height={88} />
              </div>
            ))}
          </div>
        </>
      ) : pipeline.isError ? (
        <ErrorState error={pipeline.error} what="the pipeline" onRetry={() => pipeline.refetch()} />
      ) : (
        <>
          <OpenTotals totals={pipeline.data.open_totals} />
          <Board board={pipeline.data} />
        </>
      )}
      <DealForm open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
