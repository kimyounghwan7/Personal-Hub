"use client";

import { AlertTriangle, CalendarDays, Clock, ListTodo, X } from 'lucide-react';
import { StatTile } from '@/components/molecules/StatTile';
import { StatusCard } from '@/components/molecules/StatusCard';
import { Badge } from '@/components/ui/badge';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import MonthCalendarGrid from '@/features/todos/MonthCalendarGrid';
import ScheduleMiniStrip from '@/features/todos/ScheduleMiniStrip';
import { TodoComposerForm } from '@/features/todos/TodoComposerForm';
import { TodoFilterToolbar } from '@/features/todos/TodoFilterToolbar';
import { TodoListView } from '@/features/todos/TodoListView';
import UndatedBacklogRail from '@/features/todos/UndatedBacklogRail';
import { useTodosWorkspace } from '@/features/todos/useTodosWorkspace';

export default function TodosWorkspace() {
  const workspace = useTodosWorkspace();

  if (workspace.loading) {
    return (
      <div className="flex items-center justify-center min-h-screen px-4 bg-subtle-grid">
        <Badge variant="outline" className="py-2 px-4 text-sm bg-card">
          <span className="h-2 w-2 rounded-full bg-primary-border animate-pulse" />
          Loading your workspace…
        </Badge>
      </div>
    );
  }

  if (workspace.authState === 'error') {
    return (
      <StatusCard
        icon={<AlertTriangle className="h-10 w-10 text-warning" />}
        title={workspace.errorState.title}
        description={workspace.errorState.description}
        action={
          <Button
            onClick={() => {
              void workspace.loadTodos();
            }}
            size="default"
            className="w-full"
          >
            Retry Connection
          </Button>
        }
      />
    );
  }

  if (workspace.authState === 'pending_approval') {
    return (
      <StatusCard
        icon={<Clock className="h-10 w-10 text-warning" />}
        title="Approval Pending"
        description="Your account is registered, but an administrator still needs to approve it before you can access the workspace."
        action={
          <Badge variant="warning" className="py-1.5 px-3 text-xs">
            <span className="w-2 h-2 rounded-full bg-warning animate-pulse" />
            Waiting for admin approval…
          </Badge>
        }
      />
    );
  }

  return (
    <div className="min-h-screen bg-subtle-grid pt-20 pb-16 px-4">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BrandMark size="md" variant="filled" />
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-foreground leading-tight">
                Task &amp; Calendar Workspace
              </h1>
              <p className="text-xs text-muted-foreground">
                Today · <span className="font-mono">{workspace.todayIso}</span>
              </p>
            </div>
          </div>
          <Badge variant="default" className="self-start sm:self-auto font-mono text-xs">
            {workspace.completedCount}/{workspace.activeDataset.length} completed
          </Badge>
        </div>

        {workspace.actionError ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-destructive-border bg-destructive-soft px-4 py-3 text-xs font-medium text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{workspace.actionError}</span>
            </div>
            <button
              type="button"
              onClick={workspace.clearActionError}
              className="rounded-md p-1 hover:bg-destructive/10 transition-colors"
              aria-label="Dismiss error message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatTile
            label="Total Tasks"
            value={workspace.activeDataset.length}
            icon={<ListTodo className="h-5 w-5" />}
            tone="primary"
          />
          <StatTile
            label="In Progress"
            value={workspace.pendingCount}
            icon={<CalendarDays className="h-5 w-5" />}
            tone="neutral"
          />
          <StatTile
            label="Overdue (기한 지남)"
            value={workspace.overdueCount}
            icon={<AlertTriangle className="h-5 w-5" />}
            tone="danger"
          />
          <Card className="p-4 flex flex-col justify-between bg-card border-border">
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-muted-foreground">Completion Rate</div>
              <span className="text-sm font-semibold text-primary-ink tabular-nums">
                {workspace.progressPercent}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden mt-3 border border-border/60">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${workspace.progressPercent}%` }}
              />
            </div>
          </Card>
        </div>

        <Card className="p-4 bg-card border-border">
          <TodoFilterToolbar
            workspaceView={workspace.workspaceView}
            onChangeWorkspaceView={workspace.setWorkspaceView}
            filterMode={workspace.filterMode}
            onChangeFilterMode={workspace.setFilterMode}
            counts={{
              total: workspace.activeDataset.length,
              pending: workspace.pendingCount,
              completed: workspace.completedCount,
              overdue: workspace.overdueCount,
            }}
            showSampleToggle={workspace.todos.length === 0}
            useSamplePreview={workspace.useSamplePreview}
            onToggleSamplePreview={() =>
              workspace.setUseSamplePreview((previousPreview) => !previousPreview)
            }
            searchQuery={workspace.searchQuery}
            onChangeSearchQuery={workspace.setSearchQuery}
          />
          <TodoComposerForm
            title={workspace.newTodoTitle}
            onChangeTitle={workspace.setNewTodoTitle}
            startDate={workspace.newTodoStartDate}
            onChangeStartDate={workspace.setNewTodoStartDate}
            dueDate={workspace.newTodoDueDate}
            onChangeDueDate={workspace.setNewTodoDueDate}
            category={workspace.newTodoCategory}
            onChangeCategory={workspace.setNewTodoCategory}
            priority={workspace.newTodoPriority}
            onChangePriority={workspace.setNewTodoPriority}
            onSubmit={(event) => {
              void workspace.handleAddTodo(event);
            }}
          />
        </Card>

        {workspace.workspaceView === 'calendar' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-8 xl:col-span-9">
              <MonthCalendarGrid
                year={workspace.calendarYear}
                monthZeroIndexed={workspace.calendarMonth}
                todos={workspace.filteredTodos}
                todayIso={workspace.todayIso}
                selectedDateIso={workspace.selectedDateIso}
                selectedTodoId={workspace.selectedTodo?.id ?? null}
                calendarMode={workspace.calendarMode}
                onSelectDateIso={(dateIso) => {
                  workspace.setSelectedDateIso(dateIso);
                  workspace.setNewTodoDueDate(dateIso);
                }}
                onSelectTodo={workspace.setSelectedTodo}
                onChangeMonthOffset={workspace.handleShiftCalendarMonth}
                onResetToToday={workspace.handleResetToToday}
                onChangeCalendarMode={workspace.setCalendarMode}
              />
            </div>

            <div className="lg:col-span-4 xl:col-span-3">
              <UndatedBacklogRail
                undatedTodos={workspace.undatedTodos}
                selectedTodo={workspace.selectedTodo}
                selectedDateIso={workspace.selectedDateIso}
                todayIso={workspace.todayIso}
                onSelectTodo={workspace.setSelectedTodo}
                onToggleTodoStatus={(todo) => {
                  void workspace.handleToggleTodo(todo);
                }}
                onAssignDateToTodo={(todo, targetIso) => {
                  void workspace.handleAssignDateToTodo(todo, targetIso);
                }}
                onDeleteTodo={(todoId) => {
                  void workspace.handleDeleteTodo(todoId);
                }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <ScheduleMiniStrip
              todos={workspace.filteredTodos}
              todayIso={workspace.todayIso}
              selectedDateIso={workspace.selectedDateIso}
              onSelectDateIso={workspace.setSelectedDateIso}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 xl:col-span-9">
                <TodoListView
                  todos={workspace.listFilteredByStripDate}
                  totalDatasetLength={workspace.activeDataset.length}
                  filterMode={workspace.filterMode}
                  todayIso={workspace.todayIso}
                  onSelectTodo={workspace.setSelectedTodo}
                  onToggleTodo={(todo) => {
                    void workspace.handleToggleTodo(todo);
                  }}
                  onDeleteTodo={(todoId) => {
                    void workspace.handleDeleteTodo(todoId);
                  }}
                />
              </div>

              <div className="lg:col-span-4 xl:col-span-3">
                <UndatedBacklogRail
                  undatedTodos={workspace.undatedTodos}
                  selectedTodo={workspace.selectedTodo}
                  selectedDateIso={workspace.selectedDateIso}
                  todayIso={workspace.todayIso}
                  onSelectTodo={workspace.setSelectedTodo}
                  onToggleTodoStatus={(todo) => {
                    void workspace.handleToggleTodo(todo);
                  }}
                  onAssignDateToTodo={(todo, targetIso) => {
                    void workspace.handleAssignDateToTodo(todo, targetIso);
                  }}
                  onDeleteTodo={(todoId) => {
                    void workspace.handleDeleteTodo(todoId);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
