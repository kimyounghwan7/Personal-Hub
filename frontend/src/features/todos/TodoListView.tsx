"use client";

import { CheckCircle2, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/molecules/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { extractIsoDatePart, isTodoOverdue } from '@/features/todos/calendar-math';
import { StatusFilterMode, TodoItem } from '@/features/todos/types';

type TodoListViewProps = {
  todos: TodoItem[];
  totalDatasetLength: number;
  filterMode: StatusFilterMode;
  todayIso: string;
  onSelectTodo: (todo: TodoItem) => void;
  onToggleTodo: (todo: TodoItem) => void;
  onDeleteTodo: (todoId: string) => void;
};

export function TodoListView({
  todos,
  totalDatasetLength,
  filterMode,
  todayIso,
  onSelectTodo,
  onToggleTodo,
  onDeleteTodo,
}: TodoListViewProps) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold text-foreground">Task Workspace</CardTitle>
            <CardDescription className="mt-1 text-muted-foreground">
              Organize daily priorities and track deadlines alongside your calendar.
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            {todos.length}건 표시 중
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {todos.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-7 w-7" />}
            message={
              totalDatasetLength === 0
                ? 'No tasks yet. Create your first task above.'
                : `No ${filterMode} tasks found.`
            }
          />
        ) : (
          <ul className="space-y-2">
            {todos.map((todo) => {
              const isOverdue = isTodoOverdue(todo, todayIso);
              const dueIso = extractIsoDatePart(todo.due_date);

              return (
                <li
                  key={todo.id}
                  onClick={() => onSelectTodo(todo)}
                  className="flex items-center justify-between p-3.5 bg-card rounded-xl border border-border hover:border-primary/40 transition-colors cursor-pointer"
                >
                  <div
                    className="flex items-center gap-3 min-w-0"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <Checkbox
                      checked={todo.status === 'completed'}
                      onCheckedChange={() => onToggleTodo(todo)}
                      aria-label={`Mark ${todo.title} as ${
                        todo.status === 'completed' ? 'pending' : 'completed'
                      }`}
                    />
                    <span
                      className={
                        todo.status === 'completed'
                          ? 'line-through text-muted-foreground truncate text-sm'
                          : 'text-foreground font-medium truncate text-sm'
                      }
                    >
                      {todo.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {isOverdue && <Badge variant="destructive">⚠ 지남</Badge>}
                    {dueIso && (
                      <Badge variant="outline" className="font-mono font-normal">
                        {dueIso}
                      </Badge>
                    )}
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDeleteTodo(todo.id);
                      }}
                      aria-label={`Delete ${todo.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
