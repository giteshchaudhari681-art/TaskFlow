import type { AuditEventsFilter, MyWorkFilter, TaskFilterParams } from '@taskflow/shared';

export interface ProjectListFilter {
  status?: string;
  search?: string;
}

export interface NotificationListFilter {
  limit?: number;
  unreadOnly?: boolean;
}

export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    me: () => ['auth', 'me'] as const,
    profile: () => ['auth', 'profile'] as const,
  },

  organizations: {
    all: ['organizations'] as const,
    detail: (organizationId: string) => ['organizations', organizationId] as const,
    members: (organizationId: string) => ['organizations', organizationId, 'members'] as const,
    usage: (organizationId: string) => ['organizations', organizationId, 'usage'] as const,
    auditEvents: (organizationId: string, filter?: AuditEventsFilter) =>
      ['organizations', organizationId, 'audit-events', filter ?? {}] as const,
  },

  projects: {
    all: ['projects'] as const,
    lists: (organizationId: string) => ['projects', 'list', organizationId] as const,
    list: (organizationId: string, filters?: ProjectListFilter) =>
      ['projects', 'list', organizationId, filters ?? {}] as const,
    details: () => ['projects', 'detail'] as const,
    detail: (organizationId: string, projectId: string) =>
      ['projects', 'detail', organizationId, projectId] as const,
    members: (organizationId: string, projectId: string) =>
      ['projects', 'detail', organizationId, projectId, 'members'] as const,
    dashboard: (organizationId: string, projectId: string) =>
      ['projects', 'detail', organizationId, projectId, 'dashboard'] as const,
    labels: (organizationId: string, projectId: string) =>
      ['projects', 'detail', organizationId, projectId, 'labels'] as const,
  },

  tasks: {
    all: ['tasks'] as const,
    lists: (organizationId: string, projectId: string) =>
      ['tasks', 'list', organizationId, projectId] as const,
    list: (organizationId: string, projectId: string, filters?: TaskFilterParams) =>
      ['tasks', 'list', organizationId, projectId, filters ?? {}] as const,
    details: () => ['tasks', 'detail'] as const,
    detail: (organizationId: string, projectId: string, taskId: string) =>
      ['tasks', 'detail', organizationId, projectId, taskId] as const,
  },

  work: {
    all: ['work'] as const,
    myWork: (filters?: { filter?: MyWorkFilter; projectId?: string; search?: string }) =>
      ['work', 'my-work', filters ?? {}] as const,
  },

  notifications: {
    all: ['notifications'] as const,
    unreadCount: () => ['notifications', 'unread-count'] as const,
    list: (options?: NotificationListFilter) => ['notifications', 'list', options ?? {}] as const,
    preferences: () => ['notifications', 'preferences'] as const,
  },

  health: {
    all: ['health'] as const,
    status: () => ['health', 'status'] as const,
  },
} as const;
