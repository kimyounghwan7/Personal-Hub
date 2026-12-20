import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type StatusCardProps = {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
};

export function StatusCard({ icon, title, description, action }: StatusCardProps) {
  return (
    <div className="flex items-center justify-center min-h-screen px-4 bg-subtle-grid">
      <Card className="text-center max-w-md w-full p-2 bg-card border-border">
        <CardHeader className="items-center">
          <div className="mb-2">{icon}</div>
          <CardTitle className="text-foreground font-semibold">{title}</CardTitle>
          <CardDescription className="pt-2 text-muted-foreground">{description}</CardDescription>
        </CardHeader>
        {action ? <CardContent className="flex justify-center">{action}</CardContent> : null}
      </Card>
    </div>
  );
}
