import { QueryClient, DefaultOptions } from '@tanstack/react-query';

interface HttpErrorLike {
  status?: number;
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as HttpErrorLike).status;
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
}

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const status = getHttpStatus(error);
  // Never retry 4xx client errors (auth, permission, validation, not-found)
  if (status !== undefined && status >= 400 && status < 500) {
    return false;
  }
  return failureCount < 1;
}

export const defaultQueryClientOptions: DefaultOptions = {
  queries: {
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: shouldRetryQuery,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  },
  mutations: {
    retry: false,
  },
};

export function createQueryClient(overrides?: DefaultOptions): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        ...defaultQueryClientOptions.queries,
        ...overrides?.queries,
      },
      mutations: {
        ...defaultQueryClientOptions.mutations,
        ...overrides?.mutations,
      },
    },
  });
}

export const queryClient = createQueryClient();
