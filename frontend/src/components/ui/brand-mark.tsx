import * as React from 'react';
import { cn } from '@/lib/utils';

type BrandMarkSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<BrandMarkSize, string> = {
  xs: 'h-4 w-4',
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-11 w-11',
  xl: 'h-14 w-14',
};

export type BrandMarkProps = {
  size?: BrandMarkSize;
  variant?: 'filled' | 'soft' | 'outline';
  showCheck?: boolean;
  className?: string;
};

export function BrandMark({
  size = 'md',
  variant = 'filled',
  showCheck = true,
  className,
}: BrandMarkProps) {
  const pentagonFill =
    variant === 'filled'
      ? 'fill-primary stroke-primary-border'
      : variant === 'soft'
        ? 'fill-secondary stroke-secondary-border'
        : 'fill-card stroke-primary-border';

  const innerMarkStroke =
    variant === 'filled' ? 'stroke-primary-foreground' : 'stroke-primary-ink';

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn(SIZE_CLASSES[size], 'shrink-0', className)}
    >
      <path
        d="M14.65 3.12a2.5 2.5 0 0 1 2.7 0l9.62 6.18a2.5 2.5 0 0 1 1.03 2.86l-3.44 11.12a2.5 2.5 0 0 1-2.39 1.76H9.83a2.5 2.5 0 0 1-2.39-1.76L4 12.16a2.5 2.5 0 0 1 1.03-2.86l9.62-6.18Z"
        strokeWidth="1.6"
        className={pentagonFill}
      />
      {showCheck ? (
        <path
          d="M11.6 16.35 14.55 19.3 20.6 13.25"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={innerMarkStroke}
        />
      ) : (
        <circle cx="16" cy="16.2" r="3.1" strokeWidth="2" className={innerMarkStroke} />
      )}
    </svg>
  );
}
