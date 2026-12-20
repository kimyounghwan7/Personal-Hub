"use client";

import { Calendar as CalendarIcon, LayoutList, Plus, Search, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { SegmentedToggle } from '@/components/ui/segmented-toggle';
import { StatusFilterMode, TodoCategoryTag, WorkspaceViewMode } from '@/features/todos/types';

type TodoToolbarAndComposerProps = {
  workspaceView: WorkspaceViewMode;
  onChangeWorkspaceView: (view: WorkspaceViewMode) => void;
  filterMode: StatusFilterMode;
  onChangeFilterMode: (mode: StatusFilterMode) => void;
  totalCount: number;
  pendingCount: number;
  completedCount: number;
  overdueCount: number;
  hasRealTodos: boolean;
  useSamplePreview: boolean;
  onToggleSamplePreview: () => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  newTodoTitle: string;
  onChangeNewTodoTitle: (value: string) => void;
  newTodoStartDate: string;
  onChangeNewTodoStartDate: (value: string) => void;
  newTodoDueDate: string;
  onChangeNewTodoDueDate: (value: string) => void;
  newTodoCategory: TodoCategoryTag;
  onChangeNewTodoCategory: (value: TodoCategoryTag) => void;
  newTodoPriority: number;
  onChangeNewTodoPriority: (value: number) => void;
  onSubmitAddTodo: (event: React.FormEvent) => void;
};

export function TodoToolbarAndComposer({
  workspaceView,
  onChangeWorkspaceView,
  filterMode,
  onChangeFilterMode,
  totalCount,
  pendingCount,
  completedCount,
  overdueCount,
  hasRealTodos,
  useSamplePreview,
  onToggleSamplePreview,
  searchQuery,
  onChangeSearchQuery,
  newTodoTitle,
  onChangeNewTodoTitle,
  newTodoStartDate,
  onChangeNewTodoStartDate,
  newTodoDueDate,
  onChangeNewTodoDueDate,
  newTodoCategory,
  onChangeNewTodoCategory,
  newTodoPriority,
  onChangeNewTodoPriority,
  onSubmitAddTodo,
}: TodoToolbarAndComposerProps) {
  const filterOptions = [
    { mode: 'all' as const, label: '전체', count: totalCount, tone: 'neutral' as const },
    { mode: 'pending' as const, label: '진행중', count: pendingCount, tone: 'neutral' as const },
    { mode: 'completed' as const, label: '완료', count: completedCount, tone: 'neutral' as const },
    { mode: 'overdue' as const, label: '⚠ 지남', count: overdueCount, tone: 'danger' as const },
  ];

  return (
    <Card className="p-4 bg-card border-border">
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

          {!hasRealTodos && (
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

      <form
        onSubmit={onSubmitAddTodo}
        className="mt-3.5 pt-3.5 border-t border-border flex flex-col sm:flex-row gap-2.5"
      >
        <Input
          type="text"
          value={newTodoTitle}
          onChange={(event) => onChangeNewTodoTitle(event.target.value)}
          maxLength={200}
          placeholder="Add a new task (max 200 chars)…"
          className="flex-1 h-9"
        />
        <Input
          type="date"
          value={newTodoStartDate}
          onChange={(event) => onChangeNewTodoStartDate(event.target.value)}
          className="w-full sm:w-36 h-9 text-xs font-mono"
          aria-label="Start date (optional)"
          title="시작일 (선택 — 기간 막대용)"
        />
        <Input
          type="date"
          value={newTodoDueDate}
          onChange={(event) => onChangeNewTodoDueDate(event.target.value)}
          className="w-full sm:w-36 h-9 text-xs font-mono"
          aria-label="Due date"
          title="마감일"
        />
        <select
          value={newTodoCategory}
          onChange={(event) => onChangeNewTodoCategory(event.target.value as TodoCategoryTag)}
          aria-label="Category"
          className="h-9 rounded-lg border border-input bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="Work">Work</option>
          <option value="Infra">Infra</option>
          <option value="Personal">Personal</option>
          <option value="Study">Study</option>
        </select>
        <select
          value={newTodoPriority}
          onChange={(event) => onChangeNewTodoPriority(Number(event.target.value))}
          aria-label="Priority"
          className="h-9 rounded-lg border border-input bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value={1}>P1 긴급</option>
          <option value={2}>P2 높음</option>
          <option value={3}>P3 보통</option>
          <option value={4}>P4 낮음</option>
        </select>
        <Button type="submit" className="h-9 px-4 shrink-0">
          <Plus className="h-4 w-4" />
          Add Task
        </Button>
      </form>
    </Card>
  );
}
