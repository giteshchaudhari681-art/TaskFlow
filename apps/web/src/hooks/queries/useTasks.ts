import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreateTaskPayload,
  TaskFilterParams,
  TaskListItem,
  TaskStatus,
  UpdateTaskPayload,
} from '@taskflow/shared';
import { useAuth } from '../../context/AuthContext';
import { taskApi } from '../../lib/api';
import { queryKeys } from '../../lib/queryKeys';

export function useTasksQuery(
  organizationId: string | undefined,
  projectId: string | undefined,
  filters?: TaskFilterParams,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.tasks.list(organizationId ?? '', projectId ?? '', filters),
    queryFn: ({ signal }) => taskApi.listTasks(organizationId!, projectId!, filters, signal),
    enabled:
      !authLoading &&
      isAuthenticated &&
      Boolean(organizationId) &&
      Boolean(projectId) &&
      (options?.enabled ?? true),
    staleTime: 20_000,
  });
}

export function useTaskQuery(
  organizationId: string | undefined,
  projectId: string | undefined,
  taskId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.tasks.detail(organizationId ?? '', projectId ?? '', taskId ?? ''),
    queryFn: ({ signal }) => taskApi.getTask(organizationId!, projectId!, taskId!, signal),
    enabled:
      !authLoading &&
      isAuthenticated &&
      Boolean(organizationId) &&
      Boolean(projectId) &&
      Boolean(taskId) &&
      (options?.enabled ?? true),
    staleTime: 20_000,
  });
}

export function useCreateTaskMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateTaskPayload) => taskApi.createTask(organizationId, projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.lists(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.work.all });
    },
  });
}

export function useUpdateTaskMutation(organizationId: string, projectId: string, taskId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateTaskPayload) =>
      taskApi.updateTask(organizationId, projectId, taskId, data),
    onSuccess: updated => {
      queryClient.setQueryData(queryKeys.tasks.detail(organizationId, projectId, taskId), updated);
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.lists(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.work.all });
    },
  });
}

export function useUpdateTaskStatusMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      taskApi.updateTaskStatus(organizationId, projectId, taskId, status),
    onMutate: async ({ taskId, status }) => {
      const listPrefix = queryKeys.tasks.lists(organizationId, projectId);
      await queryClient.cancelQueries({ queryKey: listPrefix });

      const previousLists = queryClient.getQueriesData<TaskListItem[]>({
        queryKey: listPrefix,
      });

      queryClient.setQueriesData<TaskListItem[]>({ queryKey: listPrefix }, old =>
        old ? old.map(t => (t.id === taskId ? { ...t, status } : t)) : old
      );

      return { previousLists };
    },
    onError: (_err, _vars, context) => {
      if (!context?.previousLists) return;
      for (const [key, data] of context.previousLists) {
        queryClient.setQueryData(key, data);
      }
    },
    onSettled: (_data, _err, { taskId }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.detail(organizationId, projectId, taskId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.lists(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.work.all });
    },
  });
}

export function useAssignTaskMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, assigneeId }: { taskId: string; assigneeId: string | null }) =>
      taskApi.updateTask(organizationId, projectId, taskId, { assigneeId }),
    onSuccess: (updated, { taskId }) => {
      queryClient.setQueryData(queryKeys.tasks.detail(organizationId, projectId, taskId), updated);
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.lists(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.work.all });
    },
  });
}

export function useArchiveTaskMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) => taskApi.archiveTask(organizationId, projectId, taskId),
    onSuccess: (updated, taskId) => {
      queryClient.setQueryData(queryKeys.tasks.detail(organizationId, projectId, taskId), updated);
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.lists(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.work.all });
    },
  });
}

export function useUnarchiveTaskMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) => taskApi.unarchiveTask(organizationId, projectId, taskId),
    onSuccess: (updated, taskId) => {
      queryClient.setQueryData(queryKeys.tasks.detail(organizationId, projectId, taskId), updated);
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.lists(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.work.all });
    },
  });
}
