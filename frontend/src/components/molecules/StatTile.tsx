import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type StatTileTone = 'neutral' | 'primary' | 'danger' | 'warning';

const VALUE_TONE_CLASS: Record<StatTileTone, string> = {
  neutral: 'text-foreground',
  primary: 'text-primary-ink',
  danger: 'text-destructive',
  warning: 'text-warning',
};

const ICON_TONE_CLASS: Record<StatTileTone, string> = {
  neutral: 'bg-muted border-border text-muted-foreground',
  primary: 'bg-secondary border-secondary-border text-primary-ink',
  danger: 'bg-destructive-soft border-destructive-border text-destructive',
  warning: 'bg-warning-soft border-warning-border text-warning',
};

type StatTileProps = {
  label: string;
  value: string | number;
  icon: ReactNode;
  tone?: StatTileTone;
  hint?: string;
};

export function StatTile({ label, value, icon, tone = 'neutral', hint }: StatTileProps) {
  return (
    <Card className="p-4 flex items-center justify-between bg-card border-border transition-colors hover:border-primary-border/60">
      <div className="min-w-0">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <div
          className={cn(
            'text-2xl font-semibold tracking-tight mt-1 tabular-nums',
            VALUE_TONE_CLASS[tone],
          )}
        >
          {value}
        </div>
        {hint ? <div className="text-[11px] text-muted-foreground mt-0.5">{hint}</div> : null}
      </div>
      <div
        className={cn(
          'h-10 w-10 rounded-xl border flex items-center justify-center shrink-0',
          ICON_TONE_CLASS[tone],
        )}
      >
        {icon}
      </div>
    </Card>
  );
}
