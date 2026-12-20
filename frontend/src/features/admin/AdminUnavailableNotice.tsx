import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { StatusCard } from '@/components/molecules/StatusCard';
import { Button } from '@/components/ui/button';

export function AdminUnavailableNotice() {
  return (
    <StatusCard
      icon={<ShieldAlert className="h-10 w-10 text-destructive" />}
      title="Admin verification unavailable"
      description="Could not verify administrator permissions with the backend service. Access is withheld until verification succeeds."
      action={
        <Button asChild variant="outline">
          <Link href="/todos">Return to Workspace</Link>
        </Button>
      }
    />
  );
}
