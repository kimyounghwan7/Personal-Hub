import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Lock,
  ServerCog,
  ShieldCheck,
} from 'lucide-react';
import { SectionHeader } from '@/components/molecules/SectionHeader';
import { Badge } from '@/components/ui/badge';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { HeroWorkspacePreview } from '@/features/landing/HeroWorkspacePreview';

const PENTAGON_PILLARS = [
  { label: '01 Focus', detail: '1줄 알약 필터와 즉시 완료 전환' },
  { label: '02 Calendar', detail: '멀티데이 Span Bar + 5주 밀도 스트립' },
  { label: '03 Backlog', detail: '미지정 백로그 원클릭 날짜 배정' },
  { label: '04 RBAC', detail: '로컬 HS256 JWT + 관리자 승인 경계' },
  { label: '05 Cost Cap', detail: '오토스케일 차단 + Cloudflare WAF' },
];

const TECH_STACK_ITEMS = [
  'Next.js 14',
  'TypeScript',
  'Atomic UI',
  'FastAPI',
  'SQLAlchemy 2.0',
  'Supabase :6543',
  'Cloudflare WAF',
  'Alembic',
  'PyJWT HS256',
  'Vitest · Ruff · Mypy',
];

const HERO_METRICS = [
  { label: 'Auth', value: 'Local HS256' },
  { label: 'Billing', value: '$0 Hard Cap' },
  { label: 'Pooler', value: 'Port 6543' },
  { label: 'Audit', value: 'Soft-Delete' },
];

export function LandingView() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground pt-14 overflow-x-hidden">
      <section className="relative w-full bg-subtle-grid border-b border-border/80">
        <div className="max-w-7xl mx-auto pt-10 sm:pt-12 pb-14 sm:pb-16 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 min-w-0 flex flex-col items-start text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-secondary-border bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground mb-5">
                <BrandMark size="xs" variant="filled" />
                Personal Hub · Calendar &amp; Tasks
              </div>

              <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08] text-foreground mb-4">
                Plan with clarity.
                <br />
                Run without surprises.
              </h1>

              <p className="text-sm sm:text-base text-muted-foreground mb-7 leading-relaxed max-w-md">
                A calm, high-density task and calendar workspace built around five engineering
                boundaries—fast local JWT gates, strict input caps, and zero-shock cloud hosting.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto mb-8">
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link href="/todos" className="inline-flex items-center justify-center gap-2">
                    Launch Workspace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                  <a
                    href="#architecture"
                    className="inline-flex items-center justify-center gap-1.5"
                  >
                    Architecture Guardrails
                  </a>
                </Button>
              </div>

              <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-border/80">
                {HERO_METRICS.map((metric) => (
                  <div key={metric.label} className="space-y-0.5">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      {metric.label}
                    </div>
                    <div className="text-xs font-semibold text-foreground font-mono">
                      {metric.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <HeroWorkspacePreview />
            </div>
          </div>
        </div>
      </section>

      <section id="architecture" className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <SectionHeader
          eyebrow="Five-Point Architecture"
          eyebrowIcon={<ServerCog className="h-3.5 w-3.5" />}
          title="Engineered for predictable speed and zero billing shock"
          description="Every layer is bounded by automated lint, type, and architecture harnesses before deployment."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7 p-6 md:p-7 border-border bg-card flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <BrandMark size="lg" variant="filled" />
                  <div>
                    <div className="text-xs font-semibold text-primary-ink uppercase tracking-wider">
                      Pentagon Workspace Model
                    </div>
                    <h3 className="text-xl font-semibold text-foreground tracking-tight">
                      Five boundaries, one cohesive workspace
                    </h3>
                  </div>
                </div>
                <Badge variant="default">Live Ready</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PENTAGON_PILLARS.map((pillar, index) => (
                  <div
                    key={pillar.label}
                    className={`rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 flex items-start gap-2.5 ${
                      index === PENTAGON_PILLARS.length - 1 ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 text-primary-ink shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">{pillar.label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-snug">
                        {pillar.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-border flex flex-wrap gap-1.5">
              {TECH_STACK_ITEMS.map((techName) => (
                <Chip key={techName} tone="neutral" size="sm">
                  {techName}
                </Chip>
              ))}
            </div>
          </Card>

          <div className="lg:col-span-5 flex flex-col gap-5">
            <Card className="border-border bg-card flex-1">
              <CardHeader className="p-6 pb-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="h-9 w-9 rounded-xl border border-secondary-border bg-secondary flex items-center justify-center text-primary-ink">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <Badge variant="outline">Cost Safety</Badge>
                </div>
                <CardTitle className="text-base font-semibold">
                  Hard-Capped Cloud Architecture
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0 space-y-3">
                <CardDescription className="leading-relaxed">
                  Cloudflare WAF Rate Limiting, 64KB payload caps, per-user row quotas, and fixed
                  single-instance containers eliminate unexpected usage bills.
                </CardDescription>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded-lg border border-border bg-muted/50 py-2 px-1">
                    <div className="text-xs font-semibold font-mono text-foreground">64 KB</div>
                    <div className="text-[10px] text-muted-foreground">Body Cap</div>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/50 py-2 px-1">
                    <div className="text-xs font-semibold font-mono text-foreground">500</div>
                    <div className="text-[10px] text-muted-foreground">Active Limit</div>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/50 py-2 px-1">
                    <div className="text-xs font-semibold font-mono text-primary-ink">1x Fixed</div>
                    <div className="text-[10px] text-muted-foreground">Auto-Scale Off</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border bg-card flex-1">
              <CardHeader className="p-6 pb-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="h-9 w-9 rounded-xl border border-secondary-border bg-secondary flex items-center justify-center text-primary-ink">
                    <Lock className="h-4 w-4" />
                  </div>
                  <Badge variant="outline">Defense-in-Depth</Badge>
                </div>
                <CardTitle className="text-base font-semibold">
                  Local JWT &amp; Admin Approval Gate
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0 space-y-3">
                <CardDescription className="leading-relaxed">
                  Sub-millisecond HS256 JWT validation with strict issuer/audience checks, fail-closed
                  admin server guards, and per-account PostgreSQL isolation.
                </CardDescription>
                <div className="pt-1">
                  <Button asChild variant="secondary" size="sm" className="w-full">
                    <Link href="/todos" className="inline-flex items-center justify-center gap-1.5">
                      <CalendarCheck2 className="h-3.5 w-3.5" />
                      Open Task &amp; Calendar Workspace
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <BrandMark size="sm" variant="filled" />
            <span className="font-semibold text-foreground">PersonalHub</span>
            <span>· Cost-safe Personal Workspace</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/todos" className="hover:text-foreground transition-colors">
              Workspace
            </Link>
            <Link href="/auth/login" className="hover:text-foreground transition-colors">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
