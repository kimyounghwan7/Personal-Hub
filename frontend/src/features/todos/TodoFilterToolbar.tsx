"use client";

import { Calendar as CalendarIcon, LayoutList, Search, Sparkles } from 'lucide-react';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { SegmentedToggle } from '@/components/ui/segmented-toggle';
import { StatusFilterMode, WorkspaceViewMode } from '@/features/todos/types';

type TodoFilterCounts = {
  total: number;
  pending: number;
  completed: number;
  overdue: number;
};

type TodoFilterToolbarProps = {
  workspaceView: WorkspaceViewMode;
  onChangeWorkspaceView: (view: WorkspaceViewMode) => void;
  filterMode: StatusFilterMode;
  onChangeFilterMode: (mode: StatusFilterMode) => void;
  counts: TodoFilterCounts;
  showSampleToggle: boolean;
  useSamplePreview: boolean;
  onToggleSamplePreview: () => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
};

export function TodoFilterToolbar({
  workspaceView,
  onChangeWorkspaceView,
  filterMode,
  onChangeFilterMode,
  counts,
  showSampleToggle,
  useSamplePreview,
  onToggleSamplePreview,
  searchQuery,
  onChangeSearchQuery,
}: TodoFilterToolbarProps) {
  const filterOptions = [
    { mode: 'all' as const, label: '전체', count: counts.total, tone: 'neutral' as const },
    { mode: 'pending' as const, label: '진행중', count: counts.pending, tone: 'neutral' as const },
    { mode: 'completed' as const, label: '완료', count: counts.completed, tone: 'neutral' as const },
    { mode: 'overdue' as const, label: '⚠ 지남', count: counts.overdue, tone: 'danger' as const },
  ];

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <SegmentedToggle<WorkspaceViewMode>
          value={workspaceView}
          onChange={onChangeWorkspaceView}
          size="sm"
          options={[
            {
              value: 'calendar',
              label: 'Calendar',
              icon: <CalendarIcon className="h-3.5 w-3.5" />,
            },
            {
              value: 'list',
              label: 'List',
              icon: <LayoutList className="h-3.5 w-3.5" />,
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {filterOptions.map((filterOption) => (
            <Chip
              key={filterOption.mode}
              tone={filterOption.tone}
              active={filterMode === filterOption.mode}
              onClick={() => onChangeFilterMode(filterOption.mode)}
              count={filterOption.count}
              size="sm"
            >
              {filterOption.label}
            </Chip>
          ))}
        </div>

        {showSampleToggle && (
          <Chip
            tone="primary"
            active={useSamplePreview}
            onClick={onToggleSamplePreview}
            size="sm"
          >
            <Sparkles className="h-3 w-3 mr-1" />
            {useSamplePreview ? '샘플 일정 켜짐' : '샘플 일정 미리보기'}
          </Chip>
        )}
      </div>

      <div className="relative w-full lg:w-64">
        <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          type="search"
          value={searchQuery}
          onChange={(event) => onChangeSearchQuery(event.target.value)}
          placeholder="할 일 검색…"
          className="h-9 pl-8 text-xs bg-muted/60 focus:bg-card"
        />
      </div>
    </div>
  );
}
