import { ToggleGroup } from 'radix-ui';
import { Fragment } from 'react';
import { useChangeStage } from '../../api/hooks';
import type { Deal, StageKey } from '../../api/types';
import { STAGES } from '../../lib/stages';

/** Moves the deal to another stage from its own page (R21). The change goes
 * through the same path as the form and the pipeline: the stage's probability,
 * today's close date for Won and Lost, and a stage-change entry. */
export function StageControl({ deal }: { deal: Deal }) {
  const change = useChangeStage();
  const current = change.isPending && change.variables ? change.variables.stage : deal.stage;

  return (
    <div className="stage-control">
      <span className="stage-control-label" id="stage-control-label">
        Move to
      </span>
      <ToggleGroup.Root
        type="single"
        aria-labelledby="stage-control-label"
        className="stage-control-steps"
        value={current}
        onValueChange={(next) => {
          if (next && next !== deal.stage) change.mutate({ id: deal.id, stage: next as StageKey });
        }}
        style={{ display: 'contents' }}
      >
        {STAGES.map((stage) => (
          <Fragment key={stage.key}>
            {stage.key === 'won' ? <span className="stage-gap" aria-hidden="true" /> : null}
            <ToggleGroup.Item
              value={stage.key}
              disabled={change.isPending}
              className={[
                'stage-step',
                stage.key === current ? `badge-stage-${stage.key}` : '',
              ].join(' ')}
            >
              {stage.label}
            </ToggleGroup.Item>
          </Fragment>
        ))}
      </ToggleGroup.Root>
    </div>
  );
}
