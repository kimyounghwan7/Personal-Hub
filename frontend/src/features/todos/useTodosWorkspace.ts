"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  buildSamplePreviewTodos,
  extractIsoDatePart,
  formatIsoDate,
  isTodoOverdue,
} from '@/features/todos/calendar-math';
import {
  CalendarMode,
  StatusFilterMode,
  TodoCategoryTag,
  TodoItem,
  WorkspaceViewMode,
} from '@/features/todos/types';
import api, {
  getApiErrorDetail,
  isNetworkError,
  isPendingApprovalError,
  isServerError,
  isUnauthorizedError,
} from '@/lib/api';
import { buildLoginPath } from '@/lib/auth-paths';

export type WorkspaceErrorState = {
  title: string;
  description: string;
};

const DEFAULT_ERROR_STATE: WorkspaceErrorState = {
  title: 'Unable to load your workspace',
  description: 'We could not load your tasks right now. Please try again.',
};

export function useTodosWorkspace() {
  const router = useRouter();
  const todayDate = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => formatIsoDate(todayDate), [todayDate]);

  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [newTodoTitle, setNewTodoTitle] = useState('');
  const [newTodoStartDate, setNewTodoStartDate] = useState('');
  const [newTodoDueDate, setNewTodoDueDate] = useState(todayIso);
  const [newTodoPriority, setNewTodoPriority] = useState<number>(2);
  const [newTodoCategory, setNewTodoCategory] = useState<TodoCategoryTag>('Work');

  const [workspaceView, setWorkspaceView] = useState<WorkspaceViewMode>('calendar');
  const [calendarMode, setCalendarMode] = useState<CalendarMode>('month');
  const [filterMode, setFilterMode] = useState<StatusFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [calendarYear, setCalendarYear] = useState<number>(todayDate.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(todayDate.getMonth());
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(todayIso);
  const [selectedTodo, setSelectedTodo] = useState<TodoItem | null>(null);
  const [useSamplePreview, setUseSamplePreview] = useState<boolean>(false);

  const [loading, setLoading] = useState(true);
  const [authState, setAuthState] = useState<'ready' | 'pending_approval' | 'error'>('ready');
  const [errorState, setErrorState] = useState<WorkspaceErrorState>(DEFAULT_ERROR_STATE);

  const loadTodos = useCallback(async () => {
    setLoading(true);
    setAuthState('ready');
    setErrorState(DEFAULT_ERROR_STATE);

    try {
      const response = await api.get<TodoItem[]>('/todos/');
      setTodos(response.data || []);
    } catch (requestError) {
      if (isUnauthorizedError(requestError)) {
        router.replace(buildLoginPath('/todos'));
        router.refresh();
        return;
      }

      if (isPendingApprovalError(requestError)) {
        setAuthState('pending_approval');
        return;
      }

      const detail = getApiErrorDetail(requestError);
      const nextErrorState = isNetworkError(requestError)
        ? {
            title: 'Backend connection issue',
            description:
              'The calendar service is unreachable right now. Check the API connection and try again.',
          }
        : isServerError(requestError)
          ? {
              title: 'Calendar service error',
              description:
                'The backend returned an unexpected error while loading your tasks. Please retry shortly.',
            }
          : {
              title: 'Unable to load your workspace',
              description: detail ?? DEFAULT_ERROR_STATE.description,
            };

      console.error('Failed to fetch todos:', requestError);
      setAuthState('error');
      setErrorState(nextErrorState);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadTodos();
  }, [loadTodos]);

  const sampleTodos = useMemo(() => buildSamplePreviewTodos(todayDate), [todayDate]);
  const activeDataset = useSamplePreview && todos.length === 0 ? sampleTodos : todos;

  const handleAddTodo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newTodoTitle.trim()) return;

    const payloadDueIso = newTodoDueDate
      ? new Date(`${newTodoDueDate}T09:00:00`).toISOString()
      : null;

    try {
      const response = await api.post<TodoItem>('/todos/', {
        title: newTodoTitle.trim(),
        started_on: newTodoStartDate || null,
        due_date: payloadDueIso,
        priority: newTodoPriority,
        category: newTodoCategory,
      });

      if (response.data) {
        setTodos((currentTodos) => [...currentTodos, response.data]);
        setNewTodoTitle('');
        setNewTodoStartDate('');
        setUseSamplePreview(false);
      }
    } catch (requestError) {
      console.error('Failed to add todo:', requestError);
    }
  };

  const handleToggleTodo = async (todo: TodoItem) => {
    if (todo.id.startsWith('sample-')) return;
    const nextStatus = todo.status === 'completed' ? 'pending' : 'completed';

    try {
      const response = await api.put<TodoItem>(`/todos/${todo.id}`, {
        status: nextStatus,
      });

      if (response.data) {
        setTodos((currentTodos) =>
          currentTodos.map((item) => (item.id === todo.id ? response.data : item)),
        );
        setSelectedTodo((currentSelected) =>
          currentSelected?.id === todo.id ? response.data : currentSelected,
        );
      }
    } catch (requestError) {
      console.error('Failed to update todo status:', requestError);
    }
  };

  const handleAssignDateToTodo = async (todo: TodoItem, targetDateIso: string) => {
    if (todo.id.startsWith('sample-')) return;
    try {
      const response = await api.put<TodoItem>(`/todos/${todo.id}`, {
        due_date: new Date(`${targetDateIso}T09:00:00`).toISOString(),
      });

      if (response.data) {
        setTodos((currentTodos) =>
          currentTodos.map((item) => (item.id === todo.id ? response.data : item)),
        );
        setSelectedTodo(response.data);
      }
    } catch (requestError) {
      console.error('Failed to assign date to todo:', requestError);
    }
  };

  const handleDeleteTodo = async (todoId: string) => {
    if (todoId.startsWith('sample-')) return;
    try {
      await api.delete(`/todos/${todoId}`);
      setTodos((currentTodos) => currentTodos.filter((item) => item.id !== todoId));
      setSelectedTodo((currentSelected) =>
        currentSelected?.id === todoId ? null : currentSelected,
      );
    } catch (requestError) {
      console.error('Failed to delete todo:', requestError);
    }
  };

  const handleShiftCalendarMonth = (monthDelta: number) => {
    const shiftedDate = new Date(calendarYear, calendarMonth + monthDelta, 1);
    setCalendarYear(shiftedDate.getFullYear());
    setCalendarMonth(shiftedDate.getMonth());
  };

  const handleResetToToday = () => {
    setCalendarYear(todayDate.getFullYear());
    setCalendarMonth(todayDate.getMonth());
    setSelectedDateIso(todayIso);
  };

  const completedCount = activeDataset.filter((todo) => todo.status === 'completed').length;
  const overdueCount = activeDataset.filter((todo) => isTodoOverdue(todo, todayIso)).length;
  const pendingCount = activeDataset.length - completedCount;
  const progressPercent =
    activeDataset.length > 0 ? Math.round((completedCount / activeDataset.length) * 100) : 0;

  const filteredTodos = activeDataset.filter((todo) => {
    if (filterMode === 'pending' && todo.status === 'completed') return false;
    if (filterMode === 'completed' && todo.status !== 'completed') return false;
    if (filterMode === 'overdue' && !isTodoOverdue(todo, todayIso)) return false;

    if (searchQuery.trim()) {
      const normalizedQuery = searchQuery.trim().toLowerCase();
      const matchesTitle = todo.title.toLowerCase().includes(normalizedQuery);
      const matchesDescription = (todo.description ?? '').toLowerCase().includes(normalizedQuery);
      if (!matchesTitle && !matchesDescription) return false;
    }

    return true;
  });

  const undatedTodos = filteredTodos.filter((todo) => !extractIsoDatePart(todo.due_date));

  const listFilteredByStripDate =
    workspaceView === 'list' && selectedDateIso
      ? filteredTodos.filter((todo) => {
          const dueIso = extractIsoDatePart(todo.due_date);
          const startIso = extractIsoDatePart(todo.started_on) ?? dueIso;
          if (!dueIso || !startIso) return false;
          return selectedDateIso >= startIso && selectedDateIso <= dueIso;
        })
      : filteredTodos;

  return {
    todayIso,
    todos,
    activeDataset,
    filteredTodos,
    undatedTodos,
    listFilteredByStripDate,
    completedCount,
    overdueCount,
    pendingCount,
    progressPercent,
    newTodoTitle,
    setNewTodoTitle,
    newTodoStartDate,
    setNewTodoStartDate,
    newTodoDueDate,
    setNewTodoDueDate,
    newTodoPriority,
    setNewTodoPriority,
    newTodoCategory,
    setNewTodoCategory,
    workspaceView,
    setWorkspaceView,
    calendarMode,
    setCalendarMode,
    filterMode,
    setFilterMode,
    searchQuery,
    setSearchQuery,
    calendarYear,
    calendarMonth,
    selectedDateIso,
    setSelectedDateIso,
    selectedTodo,
    setSelectedTodo,
    useSamplePreview,
    setUseSamplePreview,
    loading,
    authState,
    errorState,
    loadTodos,
    handleAddTodo,
    handleToggleTodo,
    handleAssignDateToTodo,
    handleDeleteTodo,
    handleShiftCalendarMonth,
    handleResetToToday,
  };
}
