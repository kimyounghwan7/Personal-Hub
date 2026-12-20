import type { ReactNode } from 'react';
import { Chip } from '@/components/ui/chip';

type SectionHeaderProps = {
  eyebrow: string;
  eyebrowIcon?: ReactNode;
  title: string;
  description: string;
};

export function SectionHeader({ eyebrow, eyebrowIcon, title, description }: SectionHeaderProps) {
  return (
    <div className="flex flex-col items-center text-center mb-10">
      <Chip tone="primary" size="md" className="mb-3">
        {eyebrowIcon}
        <span>{eyebrow}</span>
      </Chip>
      <h2 className="text-2xl sm:text-3xl font-semibold text-foreground tracking-tight">
        {title}
      </h2>
      <p className="text-sm sm:text-base text-muted-foreground mt-2.5 max-w-2xl">
        {description}
      </p>
    </div>
  );
}
