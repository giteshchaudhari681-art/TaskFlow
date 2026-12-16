import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AddProjectMemberPayload,
  CreateProjectPayload,
  ProjectRole,
  UpdateProjectPayload,
} from '@taskflow/shared';
import { useAuth } from '../../context/AuthContext';
import { labelApi, projectApi } from '../../lib/api';
import { ProjectListFilter, queryKeys } from '../../lib/queryKeys';

export function useProjectsQuery(
  organizationId: string | undefined,
  filters?: ProjectListFilter,
  options?: { enabled?: boolean; refetchOnMount?: boolean | 'always' }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const normalizedFilters = filters
    ? {
        status: filters.status && filters.status !== 'ALL' ? filters.status : undefined,
        search: filters.search?.trim() || undefined,
      }
    : undefined;

  return useQuery({
    queryKey: queryKeys.projects.list(organizationId ?? '', normalizedFilters),
    queryFn: ({ signal }) => projectApi.listProjects(organizationId!, normalizedFilters, signal),
    enabled:
      !authLoading && isAuthenticated && Boolean(organizationId) && (options?.enabled ?? true),
    staleTime: 2 * 60_000,
    refetchOnMount: options?.refetchOnMount ?? 'always',
  });
}

export function useProjectQuery(
  organizationId: string | undefined,
  projectId: string | undefined,
  options?: { enabled?: boolean; refetchOnMount?: boolean | 'always' }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.projects.detail(organizationId ?? '', projectId ?? ''),
    queryFn: ({ signal }) => projectApi.getProject(organizationId!, projectId!, signal),
    enabled:
      !authLoading &&
      isAuthenticated &&
      Boolean(organizationId) &&
      Boolean(projectId) &&
      (options?.enabled ?? true),
    staleTime: 2 * 60_000,
    refetchOnMount: options?.refetchOnMount ?? 'always',
  });
}

export function useProjectMembersQuery(
  organizationId: string | undefined,
  projectId: string | undefined,
  options?: { enabled?: boolean; refetchOnMount?: boolean | 'always' }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.projects.members(organizationId ?? '', projectId ?? ''),
    queryFn: ({ signal }) => projectApi.getMembers(organizationId!, projectId!, signal),
    enabled:
      !authLoading &&
      isAuthenticated &&
      Boolean(organizationId) &&
      Boolean(projectId) &&
      (options?.enabled ?? true),
    staleTime: 2 * 60_000,
    refetchOnMount: options?.refetchOnMount ?? 'always',
  });
}

export function useProjectDashboardQuery(
  organizationId: string | undefined,
  projectId: string | undefined,
  options?: { enabled?: boolean; refetchOnMount?: boolean | 'always' }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.projects.dashboard(organizationId ?? '', projectId ?? ''),
    queryFn: ({ signal }) => projectApi.getDashboard(organizationId!, projectId!, signal),
    enabled:
      !authLoading &&
      isAuthenticated &&
      Boolean(organizationId) &&
      Boolean(projectId) &&
      (options?.enabled ?? true),
    staleTime: 30_000,
  });
}

export function useProjectLabelsQuery(
  organizationId: string | undefined,
  projectId: string | undefined,
  options?: { enabled?: boolean; refetchOnMount?: boolean | 'always' }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.projects.labels(organizationId ?? '', projectId ?? ''),
    queryFn: () => labelApi.listLabels(organizationId!, projectId!),
    enabled:
      !authLoading &&
      isAuthenticated &&
      Boolean(organizationId) &&
      Boolean(projectId) &&
      (options?.enabled ?? true),
    staleTime: 5 * 60_000,
  });
}

export function useCreateProjectMutation(organizationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateProjectPayload) => projectApi.createProject(organizationId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists(organizationId) });
    },
  });
}

export function useUpdateProjectMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateProjectPayload) =>
      projectApi.updateProject(organizationId, projectId, data),
    onSuccess: updated => {
      queryClient.setQueryData(queryKeys.projects.detail(organizationId, projectId), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists(organizationId) });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
    },
  });
}

export function useArchiveProjectMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => projectApi.archiveProject(organizationId, projectId),
    onSuccess: updated => {
      queryClient.setQueryData(queryKeys.projects.detail(organizationId, projectId), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists(organizationId) });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
    },
  });
}

export function useUnarchiveProjectMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => projectApi.unarchiveProject(organizationId, projectId),
    onSuccess: updated => {
      queryClient.setQueryData(queryKeys.projects.detail(organizationId, projectId), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists(organizationId) });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.dashboard(organizationId, projectId),
      });
    },
  });
}

export function useAddProjectMemberMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: AddProjectMemberPayload) =>
      projectApi.addMember(organizationId, projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.members(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.detail(organizationId, projectId),
      });
    },
  });
}

export function useUpdateProjectMemberRoleMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: ProjectRole }) =>
      projectApi.updateMemberRole(organizationId, projectId, userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.members(organizationId, projectId),
      });
    },
  });
}

export function useRemoveProjectMemberMutation(organizationId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => projectApi.removeMember(organizationId, projectId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.members(organizationId, projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.detail(organizationId, projectId),
      });
    },
  });
}
