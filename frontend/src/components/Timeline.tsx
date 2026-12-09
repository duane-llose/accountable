import { useState } from 'react';
import { useDeleteActivity, useTimeline } from '../api/hooks';
import type { RecordKind } from '../api/keys';
import type { TimelineEntry as Entry } from '../api/types';
import { Button } from './Button';
import { ConfirmDelete } from './ConfirmDelete';
import { ErrorState } from './ErrorState';
import { Skeleton } from './Skeleton';
import { TimelineEntry } from './TimelineEntry';

const singular = { organizations: 'organization', contacts: 'contact', deals: 'deal' } as const;

type Props = {
  kind: RecordKind;
  id: number;
  onEdit?: (entry: Entry) => void;
  emptyMessage?: string;
};

/** A record's timeline, newest first, 30 entries at a time (R22). */
export function Timeline({ kind, id, onEdit, emptyMessage = 'Nothing logged yet.' }: Props) {
  const timeline = useTimeline(kind, id);
  const remove = useDeleteActivity();
  const [deleting, setDeleting] = useState<Entry | null>(null);

  if (timeline.isPending) {
    return (
      <div className="tl-skeleton" role="status" aria-label="Loading timeline">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="tl-skeleton-row">
            <Skeleton width={28} height={28} className="skeleton-circle" />
            <div>
              <Skeleton width="70%" />
              <Skeleton width="40%" height={12} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (timeline.isError) {
    return (
      <ErrorState error={timeline.error} what="the timeline" onRetry={() => timeline.refetch()} />
    );
  }

  const entries = timeline.data.pages.flatMap((page) => page.items);
  const current = { kind: singular[kind], id };

  return (
    <>
      {entries.length === 0 ? (
        <p className="muted tl-empty">{emptyMessage}</p>
      ) : (
        <ol className="timeline" aria-label="Timeline">
          {entries.map((entry) => (
            <TimelineEntry
              key={`${entry.kind}-${entry.id}`}
              entry={entry}
              current={current}
              onEdit={onEdit}
              onDelete={setDeleting}
            />
          ))}
        </ol>
      )}
      {timeline.hasNextPage ? (
        <div className="tl-more">
          <Button
            size="sm"
            onClick={() => timeline.fetchNextPage()}
            disabled={timeline.isFetchingNextPage}
          >
            {timeline.isFetchingNextPage ? 'Loading...' : 'Show more'}
          </Button>
        </div>
      ) : null}
      <ConfirmDelete
        kind="activity"
        target={deleting ? { id: deleting.id, name: 'this activity' } : null}
        deleting={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={(activityId) =>
          remove.mutate(activityId, { onSettled: () => setDeleting(null) })
        }
      />
    </>
  );
}
