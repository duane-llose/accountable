import { FileText } from 'lucide-react';
import { useState } from 'react';
import type { Ref } from '../../api/types';
import { Button } from '../../components/Button';
import { ActivityForm } from './ActivityForm';

type Props = {
  initial?: { contact?: Ref | null; deal?: Ref | null };
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md';
};

/** "Log activity", opening the activity form with this page's record picked. */
export function LogActivityButton({ initial, variant = 'secondary', size = 'sm' }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} icon={FileText} onClick={() => setOpen(true)}>
        Log activity
      </Button>
      <ActivityForm open={open} initial={initial} onClose={() => setOpen(false)} />
    </>
  );
}
