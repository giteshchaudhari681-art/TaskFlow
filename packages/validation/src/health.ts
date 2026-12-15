import { z } from 'zod';

export const healthCheckResponseSchema = z.object({
  status: z.enum(['healthy', 'degraded', 'unhealthy']),
  service: z.string(),
  version: z.string(),
  release: z.string().optional(),
  commitSha: z.string().optional(),
  environment: z.string(),
  timestamp: z.string(),
  uptimeSeconds: z.number().nonnegative(),
  database: z
    .object({
      status: z.enum(['connected', 'disconnected']),
      latencyMs: z.number().nonnegative().optional(),
    })
    .optional(),
});

export type HealthCheckResponse = z.infer<typeof healthCheckResponseSchema>;
