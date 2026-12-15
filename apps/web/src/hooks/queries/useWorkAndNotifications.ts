import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MyWorkFilter, TaskStatus } from '@taskflow/shared';
import { useAuth } from '../../context/AuthContext';
import { notificationApi, taskApi, workApi } from '../../lib/api';
import { NotificationListFilter, queryKeys } from '../../lib/queryKeys';

export function useMyWorkQuery(
  filters?: { filter?: MyWorkFilter; projectId?: string; search?: string },
  options?: { enabled?: boolean }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.work.myWork(filters),
    queryFn: ({ signal }) => workApi.getMyWork(filters, signal),
    enabled: !authLoading && isAuthenticated && (options?.enabled ?? true),
    staleTime: 20_000,
  });
}

export function useUpdateMyWorkTaskStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      organizationId,
      projectId,
      taskId,
      status,
    }: {
      organizationId: string;
      projectId: string;
      taskId: string;
      status: TaskStatus;
    }) => taskApi.updateTaskStatus(organizationId, projectId, taskId, status),
    onSuccess: (_data, { organizationId, projectId, taskId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.work.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.detail(organizationId, projectId, taskId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.lists(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
    },
  });
}

export function useUnreadNotificationsCountQuery(options?: { enabled?: boolean }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.notifications.unreadCount(),
    queryFn: ({ signal }) => notificationApi.getUnreadCount(signal),
    enabled: !authLoading && isAuthenticated && (options?.enabled ?? true),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

export function useNotificationsQuery(
  filter?: NotificationListFilter,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.notifications.list(filter),
    queryFn: ({ signal }) => notificationApi.list(filter, signal),
    enabled: !authLoading && isAuthenticated && (options?.enabled ?? true),
    staleTime: 15_000,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => notificationApi.markRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}
