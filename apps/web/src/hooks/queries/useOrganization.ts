import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AddMemberPayload,
  AuditEventsFilter,
  Plan,
  UpdateMemberRolePayload,
  UpdateProfilePayload,
} from '@taskflow/shared';
import { useAuth } from '../../context/AuthContext';
import { api, auditApi, usageApi } from '../../lib/api';
import { queryKeys } from '../../lib/queryKeys';

export function useProfileQuery(options?: { enabled?: boolean }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.auth.profile(),
    queryFn: ({ signal }) => api.getProfile(signal),
    enabled: !authLoading && isAuthenticated && (options?.enabled ?? true),
    staleTime: 5 * 60_000,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateProfilePayload) => api.updateProfile(data),
    onSuccess: updated => {
      queryClient.setQueryData(queryKeys.auth.profile(), updated);
    },
  });
}

export function useOrganizationMembersQuery(
  organizationId: string | undefined,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.organizations.members(organizationId ?? ''),
    queryFn: () => api.getMembers(organizationId!),
    enabled:
      !authLoading && isAuthenticated && Boolean(organizationId) && (options?.enabled ?? true),
    staleTime: 60_000,
  });
}

export function useInviteOrganizationMemberMutation(organizationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: AddMemberPayload) => api.addMember(organizationId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.organizations.members(organizationId),
      });
    },
  });
}

export function useUpdateOrganizationMemberRoleMutation(organizationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: UpdateMemberRolePayload }) =>
      api.updateMemberRole(organizationId, userId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.organizations.members(organizationId),
      });
    },
  });
}

export function useRemoveOrganizationMemberMutation(organizationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => api.removeMember(organizationId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.organizations.members(organizationId),
      });
    },
  });
}

export function useOrganizationUsageQuery(
  organizationId: string | undefined,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.organizations.usage(organizationId ?? ''),
    queryFn: ({ signal }) => usageApi.getUsage(organizationId!, signal),
    enabled:
      !authLoading && isAuthenticated && Boolean(organizationId) && (options?.enabled ?? true),
    staleTime: 60_000,
  });
}

export function useUpdatePlanMutation(organizationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (plan: Plan) => usageApi.updatePlan(organizationId, plan),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.organizations.usage(organizationId),
      });
    },
  });
}

export function useAuditEventsQuery(
  organizationId: string | undefined,
  filter?: AuditEventsFilter,
  options?: { enabled?: boolean }
) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  return useQuery({
    queryKey: queryKeys.organizations.auditEvents(organizationId ?? '', filter),
    queryFn: ({ signal }) => auditApi.listAuditEvents(organizationId!, filter, signal),
    enabled:
      !authLoading && isAuthenticated && Boolean(organizationId) && (options?.enabled ?? true),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}
