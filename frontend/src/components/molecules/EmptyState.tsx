import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type EmptyStateProps = {
  icon: ReactNode;
  message: string;
  className?: string;
};

export function EmptyState({ icon, message, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-dashed border-border bg-muted/60 py-10 px-4 text-center',
        className,
      )}
    >
      <div className="flex justify-center mb-2 text-muted-foreground">{icon}</div>
      <p className="text-xs sm:text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
