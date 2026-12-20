"use client";

import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TodoCategoryTag } from '@/features/todos/types';

type TodoComposerFormProps = {
  title: string;
  onChangeTitle: (value: string) => void;
  startDate: string;
  onChangeStartDate: (value: string) => void;
  dueDate: string;
  onChangeDueDate: (value: string) => void;
  category: TodoCategoryTag;
  onChangeCategory: (value: TodoCategoryTag) => void;
  priority: number;
  onChangePriority: (value: number) => void;
  onSubmit: (event: React.FormEvent) => void;
};

export function TodoComposerForm({
  title,
  onChangeTitle,
  startDate,
  onChangeStartDate,
  dueDate,
  onChangeDueDate,
  category,
  onChangeCategory,
  priority,
  onChangePriority,
  onSubmit,
}: TodoComposerFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="mt-3.5 pt-3.5 border-t border-border flex flex-col sm:flex-row gap-2.5"
    >
      <Input
        type="text"
        value={title}
        onChange={(event) => onChangeTitle(event.target.value)}
        maxLength={200}
        placeholder="Add a new task (max 200 chars)…"
        className="flex-1 h-9"
      />
      <Input
        type="date"
        value={startDate}
        onChange={(event) => onChangeStartDate(event.target.value)}
        className="w-full sm:w-36 h-9 text-xs font-mono"
        aria-label="Start date (optional)"
        title="시작일 (선택 — 기간 막대용)"
      />
      <Input
        type="date"
        value={dueDate}
        onChange={(event) => onChangeDueDate(event.target.value)}
        className="w-full sm:w-36 h-9 text-xs font-mono"
        aria-label="Due date"
        title="마감일"
      />
      <select
        value={category}
        onChange={(event) => onChangeCategory(event.target.value as TodoCategoryTag)}
        aria-label="Category"
        className="h-9 rounded-lg border border-input bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      >
        <option value="Work">Work</option>
        <option value="Infra">Infra</option>
        <option value="Personal">Personal</option>
        <option value="Study">Study</option>
      </select>
      <select
        value={priority}
        onChange={(event) => onChangePriority(Number(event.target.value))}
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
  );
}
