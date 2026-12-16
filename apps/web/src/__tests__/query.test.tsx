import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProjectStatus, TaskPriority, TaskStatus } from '@taskflow/shared';
import { createQueryClient, defaultQueryClientOptions, shouldRetryQuery } from '../lib/queryClient';
import { queryKeys } from '../lib/queryKeys';
import { useCreateProjectMutation, useProjectsQuery } from '../hooks/queries/useProjects';
import {
  useCreateTaskMutation,
  useTasksQuery,
  useUpdateTaskStatusMutation,
} from '../hooks/queries/useTasks';
import { ProjectsList } from '../components/projects/ProjectsList';
import { TaskList } from '../components/tasks/TaskList';
import * as apiModule from '../lib/api';

const mockUseAuth = vi.fn();

vi.mock('../context/AuthContext', async importOriginal => {
  const actual = await importOriginal<typeof import('../context/AuthContext')>();
  return {
    ...actual,
    useAuth: () => mockUseAuth(),
  };
});

function createWrapper(client: QueryClient): React.FC<{ children: React.ReactNode }> {
  const QueryWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return QueryWrapper;
}

describe('TanStack Query Infrastructure & Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', name: 'Alex Chen', email: 'alex@taskflow.dev' },
      activeOrg: { organizationId: 'org-1', name: 'TaskFlow', role: 'OWNER' },
      organizations: [{ organizationId: 'org-1', name: 'TaskFlow', role: 'OWNER' }],
      setActiveOrg: vi.fn(),
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      updateUser: vi.fn(),
    });
  });

  describe('QueryClient & Query Keys', () => {
    it('configures sensible default query and mutation options', () => {
      expect(defaultQueryClientOptions.queries?.staleTime).toBe(60_000);
      expect(defaultQueryClientOptions.queries?.gcTime).toBe(5 * 60_000);
      expect(defaultQueryClientOptions.queries?.refetchOnWindowFocus).toBe(false);
      expect(defaultQueryClientOptions.mutations?.retry).toBe(false);
    });

    it('skips retries for 4xx HTTP errors and retries once for 5xx/network errors', () => {
      expect(shouldRetryQuery(0, { status: 401 })).toBe(false);
      expect(shouldRetryQuery(0, { status: 403 })).toBe(false);
      expect(shouldRetryQuery(0, { status: 404 })).toBe(false);
      expect(shouldRetryQuery(0, { status: 500 })).toBe(true);
      expect(shouldRetryQuery(1, { status: 500 })).toBe(false);
      expect(shouldRetryQuery(0, new Error('Network error'))).toBe(true);
    });

    it('produces hierarchical, deterministic query keys without tokens', () => {
      const listKey = queryKeys.projects.list('org-1', { status: 'ACTIVE' });
      const detailKey = queryKeys.projects.detail('org-1', 'proj-1');
      const tasksKey = queryKeys.tasks.list('org-1', 'proj-1', { status: TaskStatus.TODO });

      expect(listKey).toEqual(['projects', 'list', 'org-1', { status: 'ACTIVE' }]);
      expect(detailKey).toEqual(['projects', 'detail', 'org-1', 'proj-1']);
      expect(tasksKey).toEqual(['tasks', 'list', 'org-1', 'proj-1', { status: TaskStatus.TODO }]);
      expect(JSON.stringify(queryKeys.auth.me())).not.toContain('token');
    });
  });

  describe('Auth Gating & Cache Isolation', () => {
    it('does not run protected queries while auth is initializing or unauthenticated', () => {
      const listProjectsSpy = vi.spyOn(apiModule.projectApi, 'listProjects');
      const listTasksSpy = vi.spyOn(apiModule.taskApi, 'listTasks');
      const client = createQueryClient({ queries: { retry: false } });

      mockUseAuth.mockReturnValue({
        user: null,
        activeOrg: null,
        organizations: [],
        isAuthenticated: false,
        isLoading: true,
      });

      const { rerender } = renderHook(() => useProjectsQuery('org-1'), {
        wrapper: createWrapper(client),
      });
      renderHook(() => useTasksQuery('org-1', 'proj-1'), {
        wrapper: createWrapper(client),
      });

      expect(listProjectsSpy).not.toHaveBeenCalled();
      expect(listTasksSpy).not.toHaveBeenCalled();

      mockUseAuth.mockReturnValue({
        user: null,
        activeOrg: null,
        organizations: [],
        isAuthenticated: false,
        isLoading: false,
      });
      rerender();

      expect(listProjectsSpy).not.toHaveBeenCalled();
      expect(listTasksSpy).not.toHaveBeenCalled();
    });

    it('clears cached user data on logout and when switching accounts via login', async () => {
      const client = createQueryClient({ queries: { retry: false } });
      client.setQueryData(queryKeys.projects.list('org-1'), [{ id: 'secret-proj' }]);

      vi.spyOn(apiModule.api, 'refresh').mockResolvedValue(null);
      vi.spyOn(apiModule.api, 'logout').mockResolvedValue(undefined);
      vi.spyOn(apiModule.api, 'login').mockResolvedValue({
        accessToken: 'new-token',
        user: { id: 'user-2', name: 'Sam', email: 'sam@taskflow.dev' },
      } as never);
      vi.spyOn(apiModule.api, 'getMe').mockResolvedValue({
        user: { id: 'user-2', name: 'Sam', email: 'sam@taskflow.dev' },
        organizations: [{ organizationId: 'org-2', name: 'Org 2', role: 'MEMBER' }],
      } as never);

      const actualAuth =
        await vi.importActual<typeof import('../context/AuthContext')>('../context/AuthContext');
      const RealAuthProvider = actualAuth.AuthProvider;
      const useRealAuth = actualAuth.useAuth;

      let authActions: ReturnType<typeof useRealAuth> | null = null;
      const Consumer: React.FC = () => {
        const auth = useRealAuth();
        authActions = auth;
        return <div>{auth.isLoading ? 'loading' : 'ready'}</div>;
      };

      render(
        <QueryClientProvider client={client}>
          <RealAuthProvider>
            <Consumer />
          </RealAuthProvider>
        </QueryClientProvider>
      );

      await waitFor(() => expect(screen.getByText('ready')).toBeInTheDocument());
      expect(client.getQueryData(queryKeys.projects.list('org-1'))).toEqual([
        { id: 'secret-proj' },
      ]);

      await act(async () => {
        await authActions!.logout();
      });
      expect(client.getQueryData(queryKeys.projects.list('org-1'))).toBeUndefined();

      client.setQueryData(queryKeys.projects.list('org-1'), [{ id: 'stale-user-1-proj' }]);
      await act(async () => {
        await authActions!.login({ email: 'sam@taskflow.dev', password: 'Password123!' });
      });
      expect(client.getQueryData(queryKeys.projects.list('org-1'))).toBeUndefined();
    });
  });

  describe('Projects Queries & Mutations', () => {
    it('renders loading, project rows, empty state, and error state in ProjectsList', async () => {
      const client = createQueryClient({ queries: { retry: false } });
      const listSpy = vi.spyOn(apiModule.projectApi, 'listProjects').mockResolvedValueOnce([
        {
          id: 'proj-1',
          organizationId: 'org-1',
          name: 'Core Platform',
          key: 'CORE',
          status: ProjectStatus.ACTIVE,
          color: '#06b6d4',
          memberCount: 3,
          taskCount: 8,
          userRole: 'LEAD',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } as never,
      ]);

      render(
        <QueryClientProvider client={client}>
          <ProjectsList
            organizationId="org-1"
            organizationName="TaskFlow"
            onSelectProject={vi.fn()}
          />
        </QueryClientProvider>
      );

      await waitFor(() => expect(screen.getByText('Core Platform')).toBeInTheDocument());
      expect(listSpy).toHaveBeenCalledTimes(1);

      const emptyClient = createQueryClient({ queries: { retry: false } });
      listSpy.mockResolvedValueOnce([]);
      render(
        <QueryClientProvider client={emptyClient}>
          <ProjectsList
            organizationId="org-1"
            organizationName="TaskFlow"
            onSelectProject={vi.fn()}
          />
        </QueryClientProvider>
      );
      await waitFor(() => expect(screen.getByText('No projects found')).toBeInTheDocument());

      const errClient = createQueryClient({ queries: { retry: false } });
      listSpy.mockRejectedValueOnce(new Error('Projects service unavailable'));
      render(
        <QueryClientProvider client={errClient}>
          <ProjectsList
            organizationId="org-1"
            organizationName="TaskFlow"
            onSelectProject={vi.fn()}
          />
        </QueryClientProvider>
      );
      await waitFor(() =>
        expect(screen.getByText('Projects service unavailable')).toBeInTheDocument()
      );
    });

    it('refetches projects on mount even when cached list is within staleTime', async () => {
      const client = createQueryClient({ queries: { retry: false } });
      client.setQueryData(queryKeys.projects.list('org-1', {}), []);

      const listSpy = vi.spyOn(apiModule.projectApi, 'listProjects').mockResolvedValueOnce([
        {
          id: 'proj-api',
          organizationId: 'org-1',
          name: 'API Provisioned Project',
          key: 'APIP',
          status: ProjectStatus.ACTIVE,
          color: '#06b6d4',
          memberCount: 1,
          taskCount: 0,
          userRole: 'LEAD',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } as never,
      ]);

      render(
        <QueryClientProvider client={client}>
          <ProjectsList
            organizationId="org-1"
            organizationName="TaskFlow"
            onSelectProject={vi.fn()}
          />
        </QueryClientProvider>
      );

      await waitFor(() => expect(screen.getByText('API Provisioned Project')).toBeInTheDocument());
      expect(listSpy).toHaveBeenCalledTimes(1);
    });

    it('invalidates project lists after create project mutation', async () => {
      const client = createQueryClient({ queries: { retry: false } });
      const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
      vi.spyOn(apiModule.projectApi, 'createProject').mockResolvedValue({
        id: 'proj-new',
        name: 'New Project',
      } as never);

      const { result } = renderHook(() => useCreateProjectMutation('org-1'), {
        wrapper: createWrapper(client),
      });

      await act(async () => {
        await result.current.mutateAsync({
          name: 'New Project',
          key: 'NEWP',
          status: ProjectStatus.PLANNING,
        });
      });

      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.projects.lists('org-1'),
      });
    });
  });

  describe('Tasks Queries, Mutations & Optimistic Rollback', () => {
    it('renders tasks and error state in TaskList', async () => {
      const client = createQueryClient({ queries: { retry: false } });
      vi.spyOn(apiModule.labelApi, 'listLabels').mockResolvedValue([]);
      vi.spyOn(apiModule.taskApi, 'listTasks').mockResolvedValueOnce([
        {
          id: 'task-1',
          projectId: 'proj-1',
          issueKey: 'CORE-1',
          title: 'Integrate TanStack Query',
          status: TaskStatus.IN_PROGRESS,
          priority: TaskPriority.HIGH,
          labels: [],
          subtasksCount: 0,
          completedSubtasksCount: 0,
          commentsCount: 0,
        } as never,
      ]);

      render(
        <QueryClientProvider client={client}>
          <TaskList
            organizationId="org-1"
            projectId="proj-1"
            projectKey="CORE"
            members={[]}
            canManageTasks
          />
        </QueryClientProvider>
      );

      await waitFor(() => expect(screen.getByText('Integrate TanStack Query')).toBeInTheDocument());

      const errClient = createQueryClient({ queries: { retry: false } });
      vi.spyOn(apiModule.taskApi, 'listTasks').mockRejectedValueOnce(new Error('Task load failed'));

      render(
        <QueryClientProvider client={errClient}>
          <TaskList
            organizationId="org-1"
            projectId="proj-1"
            projectKey="CORE"
            members={[]}
            canManageTasks
          />
        </QueryClientProvider>
      );

      await waitFor(() => expect(screen.getByText('Task load failed')).toBeInTheDocument());
    });

    it('invalidates task lists, project dashboard, and my work on create task mutation', async () => {
      const client = createQueryClient({ queries: { retry: false } });
      const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
      vi.spyOn(apiModule.taskApi, 'createTask').mockResolvedValue({
        id: 'task-new',
        title: 'Created Task',
      } as never);

      const { result } = renderHook(() => useCreateTaskMutation('org-1', 'proj-1'), {
        wrapper: createWrapper(client),
      });

      await act(async () => {
        await result.current.mutateAsync({
          title: 'Created Task',
          status: TaskStatus.TODO,
          priority: TaskPriority.MEDIUM,
        });
      });

      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.tasks.lists('org-1', 'proj-1'),
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.projects.dashboard('org-1', 'proj-1'),
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.work.all,
      });
    });

    it('rolls back optimistic task status update when server mutation fails', async () => {
      const client = createQueryClient({ queries: { retry: false } });
      const listKey = queryKeys.tasks.list('org-1', 'proj-1', {});
      client.setQueryData(listKey, [{ id: 'task-1', title: 'Alpha', status: TaskStatus.TODO }]);

      vi.spyOn(apiModule.taskApi, 'updateTaskStatus').mockRejectedValueOnce(new Error('Forbidden'));

      const { result } = renderHook(() => useUpdateTaskStatusMutation('org-1', 'proj-1'), {
        wrapper: createWrapper(client),
      });

      await act(async () => {
        await expect(
          result.current.mutateAsync({ taskId: 'task-1', status: TaskStatus.DONE })
        ).rejects.toThrow('Forbidden');
      });

      const cached = client.getQueryData<Array<{ id: string; status: TaskStatus }>>(listKey);
      expect(cached?.[0]?.status).toBe(TaskStatus.TODO);
    });
  });
});
