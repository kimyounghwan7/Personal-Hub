import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const chipVariants = cva(
  'inline-flex items-center justify-center font-medium transition-all select-none',
  {
    variants: {
      shape: {
        pill: 'rounded-full',
        rounded: 'rounded-lg',
      },
      size: {
        sm: 'text-xs px-2.5 py-0.5 gap-1.5 h-6',
        md: 'text-xs sm:text-sm px-3 py-1 gap-1.5 h-7 sm:h-8',
      },
    },
    defaultVariants: {
      shape: 'pill',
      size: 'md',
    },
  },
);

export type ChipTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

export interface ChipProps
  extends Omit<React.HTMLAttributes<HTMLElement>, 'onChange'>,
    VariantProps<typeof chipVariants> {
  tone?: ChipTone;
  active?: boolean;
  dotColor?: string;
  count?: number;
  disabled?: boolean;
}

function resolveChipToneClass(tone: ChipTone, active: boolean | undefined): string {
  if (active === true) {
    if (tone === 'danger') {
      return 'bg-destructive text-destructive-foreground border border-destructive shadow-sm font-semibold';
    }
    return 'bg-primary text-primary-foreground border border-primary-border shadow-sm font-semibold';
  }

  if (active === false) {
    return 'bg-card text-muted-foreground border border-border hover:bg-muted hover:text-foreground hover:border-primary-border/60 cursor-pointer';
  }

  switch (tone) {
    case 'primary':
    case 'success':
      return 'bg-secondary text-secondary-foreground border border-secondary-border';
    case 'warning':
      return 'bg-warning-soft text-warning border border-warning-border';
    case 'danger':
      return 'bg-destructive-soft text-destructive border border-destructive-border font-semibold';
    case 'neutral':
    default:
      return 'bg-muted text-muted-foreground border border-border';
  }
}

const Chip = React.forwardRef<HTMLElement, ChipProps>(
  (
    {
      className,
      tone = 'neutral',
      shape,
      size,
      active,
      dotColor,
      count,
      disabled = false,
      onClick,
      children,
      ...otherProps
    },
    forwardedRef,
  ) => {
    const isInteractive = active !== undefined || Boolean(onClick);
    const toneClassName = resolveChipToneClass(tone, active);

    const content = (
      <>
        {dotColor ? (
          <span
            className="h-1.5 w-1.5 rounded-full shrink-0"
            style={{ backgroundColor: dotColor }}
            aria-hidden="true"
          />
        ) : null}
        <span className="inline-flex items-center gap-1 leading-none">{children}</span>
        {count !== undefined ? (
          <span
            className={cn(
              'ml-0.5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums',
              active === true
                ? tone === 'danger'
                  ? 'bg-destructive-foreground/20 text-destructive-foreground'
                  : 'bg-primary-foreground/15 text-primary-foreground'
                : 'bg-foreground/5 text-inherit',
            )}
          >
            {count}
          </span>
        ) : null}
      </>
    );

    if (isInteractive) {
      return (
        <button
          ref={forwardedRef as React.ForwardedRef<HTMLButtonElement>}
          type="button"
          aria-pressed={active}
          disabled={disabled}
          onClick={onClick as React.MouseEventHandler<HTMLButtonElement>}
          className={cn(
            chipVariants({ shape, size }),
            toneClassName,
            disabled && 'opacity-50 pointer-events-none cursor-not-allowed',
            className,
          )}
          {...(otherProps as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        >
          {content}
        </button>
      );
    }

    return (
      <span
        ref={forwardedRef as React.ForwardedRef<HTMLSpanElement>}
        className={cn(chipVariants({ shape, size }), toneClassName, className)}
        {...(otherProps as React.HTMLAttributes<HTMLSpanElement>)}
      >
        {content}
      </span>
    );
  },
);

Chip.displayName = 'Chip';

export { Chip, chipVariants };
