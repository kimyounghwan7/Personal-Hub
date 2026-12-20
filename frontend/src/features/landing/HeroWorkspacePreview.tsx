import { Check, Clock3 } from 'lucide-react';
import { BrandMark } from '@/components/ui/brand-mark';
import { Chip } from '@/components/ui/chip';

export function HeroWorkspacePreview() {
  return (
    <div className="rounded-2xl border border-border bg-card surface-elevated overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-muted/80 border-b border-border">
        <div className="flex items-center gap-2">
          <BrandMark size="xs" variant="filled" />
          <span className="text-xs font-semibold text-foreground">PersonalHub Workspace</span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground bg-card border border-border px-2.5 py-0.5 rounded-md">
          /todos · Month
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-primary-ink font-medium">
          <span className="h-1.5 w-1.5 rounded-full bg-primary-border" />
          Synced
        </div>
      </div>

      <div className="px-4 py-3 border-b border-border bg-card flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip tone="primary" active={true} count={12} size="sm">
            전체
          </Chip>
          <Chip tone="neutral" active={false} count={8} size="sm">
            진행중
          </Chip>
          <Chip tone="neutral" active={false} count={3} size="sm">
            완료
          </Chip>
          <Chip tone="danger" active={false} count={1} size="sm">
            지남
          </Chip>
        </div>

        <div className="inline-flex items-center rounded-lg bg-muted p-0.5 border border-border text-[11px] font-medium">
          <span className="px-2.5 py-0.5 rounded-md bg-primary text-primary-foreground border border-primary-border font-semibold">
            Month
          </span>
          <span className="px-2.5 py-0.5 text-muted-foreground">Agenda</span>
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3.5 bg-background/60">
        <div className="md:col-span-8 min-w-0 border border-border rounded-xl overflow-x-auto bg-card">
          <div className="min-w-[320px]">
          <div className="grid grid-cols-7 border-b border-border bg-muted/70 text-[10px] font-semibold tracking-wider text-muted-foreground text-center py-1.5">
            <span>MON</span>
            <span>TUE</span>
            <span>WED</span>
            <span>THU</span>
            <span>FRI</span>
            <span className="opacity-60">SAT</span>
            <span className="opacity-60">SUN</span>
          </div>

          <div className="grid grid-cols-7 divide-x divide-border/80 border-b border-border/80 min-h-[68px] text-[11px]">
            <div className="p-1.5 text-muted-foreground/70">14</div>
            <div className="p-1.5">
              <span className="font-medium text-foreground">15</span>
              <div className="mt-1 px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border truncate text-[10px]">
                API 계약
              </div>
            </div>
            <div className="col-span-3 p-1.5 bg-secondary/35">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                <span className="font-medium text-foreground">16</span>
                <span>17–18</span>
              </div>
              <div className="px-2 py-1 rounded-md bg-secondary border border-secondary-border text-secondary-foreground text-[10px] font-semibold truncate">
                Cloudflare WAF · Rate Limit 검증
              </div>
            </div>
            <div className="p-1.5 text-muted-foreground/70">19</div>
            <div className="p-1.5 text-muted-foreground/70">20</div>
          </div>

          <div className="grid grid-cols-7 divide-x divide-border/80 min-h-[72px] text-[11px]">
            <div className="p-1.5 bg-secondary/50 ring-1 ring-inset ring-primary-border/60">
              <div className="flex items-center justify-between gap-1">
                <span className="h-5 min-w-[20px] px-1 rounded-md bg-primary text-primary-foreground border border-primary-border flex items-center justify-center font-semibold text-[10px]">
                  21
                </span>
              </div>
              <div className="mt-1.5 px-1.5 py-0.5 rounded bg-destructive-soft text-destructive border border-destructive-border font-semibold truncate text-[10px]">
                ⚠ DB 작업
              </div>
            </div>
            <div className="p-1.5">
              <span className="font-medium text-foreground">22</span>
              <div className="mt-1.5 px-1.5 py-0.5 rounded bg-muted text-muted-foreground line-through truncate text-[10px] flex items-center gap-1">
                <Check className="h-2.5 w-2.5 text-primary-ink shrink-0" />
                CI 린트
              </div>
            </div>
            <div className="p-1.5">
              <span className="font-medium text-foreground">23</span>
            </div>
            <div className="col-span-2 p-1.5">
              <span className="font-medium text-foreground">24</span>
              <div className="mt-1.5 px-2 py-0.5 rounded-md bg-secondary border border-secondary-border text-secondary-foreground font-medium truncate text-[10px]">
                Render + Vercel 실배포
              </div>
            </div>
            <div className="p-1.5 text-muted-foreground/70">26</div>
            <div className="p-1.5 text-muted-foreground/70">27</div>
          </div>
          </div>
        </div>

        <div className="md:col-span-4 min-w-0 flex flex-col gap-2.5">
          <div className="rounded-xl border border-secondary-border bg-card p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary-ink">
                <BrandMark size="xs" variant="soft" showCheck={false} />
                Task Peek
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">P1 · Infra</span>
            </div>
            <div className="text-xs font-semibold text-foreground leading-snug">
              Cloudflare WAF · Rate Limit 검증
            </div>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-border/70">
              <span className="font-mono">12-16 → 12-18</span>
              <span className="px-1.5 py-0.5 rounded-full bg-secondary text-secondary-foreground border border-secondary-border font-semibold">
                진행 중
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3 space-y-2 flex-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-foreground flex items-center gap-1">
                <Clock3 className="h-3 w-3 text-primary-ink" />
                백로그
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">2건</span>
            </div>
            <div className="space-y-1.5">
              <div className="px-2 py-1.5 rounded-lg border border-border bg-muted/50 text-[10px] text-foreground truncate">
                도메인 DNS Proxy 연결
              </div>
              <div className="px-2 py-1.5 rounded-lg border border-border bg-muted/50 text-[10px] text-foreground truncate">
                Supabase Spend Cap 확인
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
