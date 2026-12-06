import { Check } from 'lucide-react';
import { Checkbox } from 'radix-ui';
import { useToggleFollowUp } from '../api/hooks';

type Props = { activityId: number; done: boolean; label: string };

/** Marks a follow-up done, or not done, straight away (R25). */
export function FollowUpCheckbox({ activityId, done, label }: Props) {
  const toggle = useToggleFollowUp();
  const checked = toggle.isPending ? Boolean(toggle.variables?.done) : done;
  return (
    <Checkbox.Root
      className="checkbox"
      checked={checked}
      aria-label={label}
      disabled={toggle.isPending}
      onCheckedChange={(value) => toggle.mutate({ id: activityId, done: value === true })}
    >
      <Checkbox.Indicator>
        <Check size={13} strokeWidth={3} aria-hidden="true" />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
}
