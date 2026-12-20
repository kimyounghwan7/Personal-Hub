import { describe, expect, it } from 'vitest';
import {
  buildMonthWeekRows,
  extractIsoDatePart,
  isTodoOverdue,
  toUtcDueDateIso,
} from '@/features/todos/calendar-math';
import type { TodoItem } from '@/features/todos/types';

function makeTodo(overrides: Partial<TodoItem>): TodoItem {
  return {
    id: 'todo-1',
    title: 'Sample Task',
    description: null,
    status: 'pending',
    started_on: null,
    due_date: null,
    priority: 2,
    category: 'Work',
    ...overrides,
  };
}

describe('calendar-math', () => {
  it('extracts ISO date portion from date and timestamp strings consistently with toUtcDueDateIso', () => {
    expect(toUtcDueDateIso('2026-12-20')).toBe('2026-12-20T12:00:00.000Z');
    expect(extractIsoDatePart(toUtcDueDateIso('2026-12-20'))).toBe('2026-12-20');
    expect(extractIsoDatePart('2026-12-20T09:00:00.000Z')).toBe('2026-12-20');
    expect(extractIsoDatePart('2026-12-20')).toBe('2026-12-20');
    expect(extractIsoDatePart(null)).toBeNull();
    expect(extractIsoDatePart('')).toBeNull();
  });

  it('flags only incomplete past-due tasks as overdue', () => {
    expect(isTodoOverdue(makeTodo({ due_date: '2026-12-19T09:00:00Z' }), '2026-12-20')).toBe(true);
    expect(isTodoOverdue(makeTodo({ due_date: '2026-12-20T09:00:00Z' }), '2026-12-20')).toBe(false);
    expect(
      isTodoOverdue(
        makeTodo({ due_date: '2026-12-19T09:00:00Z', status: 'completed' }),
        '2026-12-20',
      ),
    ).toBe(false);
  });

  it('allocates non-overlapping lanes for overlapping multi-day spans', () => {
    const firstSpan = makeTodo({
      id: 'span-1',
      title: 'WAF Rollout',
      started_on: '2026-12-14',
      due_date: '2026-12-17T09:00:00Z',
    });
    const secondSpan = makeTodo({
      id: 'span-2',
      title: 'DB Migration',
      started_on: '2026-12-15',
      due_date: '2026-12-18T09:00:00Z',
    });

    const weekRows = buildMonthWeekRows(2026, 11, [firstSpan, secondSpan]);
    const matchingWeek = weekRows.find((row) => row.spanSegments.length === 2);

    expect(matchingWeek).toBeDefined();
    expect(matchingWeek?.spanSegments.map((segment) => segment.laneIndex)).toEqual([0, 1]);
  });
});
