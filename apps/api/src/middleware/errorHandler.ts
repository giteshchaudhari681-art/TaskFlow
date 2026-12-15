import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ERROR_CODES, HTTP_STATUS } from '@taskflow/shared';
import { sendError } from '../utils/response.js';
import { env } from '../config/env.js';
import { captureException } from '../monitoring/sentry.js';

export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly message: string,
    public readonly statusCode: number = HTTP_STATUS.BAD_REQUEST,
    public readonly details?: unknown
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

interface ZodIssueLike {
  path: Array<string | number>;
  message: string;
  code: string;
}

export const extractZodIssues = (err: unknown): ZodIssueLike[] | null => {
  if (err instanceof ZodError) {
    return err.issues as ZodIssueLike[];
  }
  if (!err || typeof err !== 'object') return null;
  const candidate = err as { name?: unknown; issues?: unknown; errors?: unknown };
  if (candidate.name !== 'ZodError') return null;
  if (Array.isArray(candidate.issues)) return candidate.issues as ZodIssueLike[];
  if (Array.isArray(candidate.errors)) return candidate.errors as ZodIssueLike[];
  return null;
};

export const isZodError = (err: unknown): boolean => extractZodIssues(err) !== null;

/**
 * Detects Prisma and PostgreSQL infrastructure connection/pool failures.
 */
export const isDatabaseConnectionError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const errorObj = err as Record<string, unknown>;
  const name = typeof errorObj.name === 'string' ? errorObj.name : '';
  const code = typeof errorObj.code === 'string' ? errorObj.code : '';

  if (name === 'PrismaClientInitializationError' || name === 'PrismaClientRustPanicError') {
    return true;
  }

  // P1000 to P1017: Prisma database connection/authentication/unreachable codes
  // P2024: Connection pool timeout
  if (code.startsWith('P10') || code === 'P2024') {
    return true;
  }

  const message = typeof errorObj.message === 'string' ? errorObj.message : '';
  if (
    message.includes("Can't reach database server") ||
    message.includes('Connection to database failed') ||
    message.includes('timed out fetching a new connection from the connection pool')
  ) {
    return true;
  }

  return false;
};

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): Response => {
  // Handle AppError instances
  if (err instanceof AppError) {
    // Only capture high-severity unexpected AppErrors (5xx)
    if (err.statusCode >= 500) {
      captureException(err, {
        requestId: req.id || (req.headers['x-request-id'] as string),
        userId: req.user?.id,
        organizationId: req.orgMember?.organizationId,
        route: req.path,
        method: req.method,
        statusCode: err.statusCode,
      });
    }
    const meta =
      (err as unknown as { entitlementDetails?: unknown }).entitlementDetails ?? err.details;
    return sendError(res, err.code, err.message, err.statusCode, err.details, meta);
  }

  // Handle Zod validation errors (expected 400 operational error, filtered from Sentry).
  // Use structural detection so ZodError instances from sibling workspace packages (e.g. @taskflow/validation)
  // are still recognized even when multiple zod package copies exist.
  const zodIssues = extractZodIssues(err);
  if (zodIssues) {
    const issues = zodIssues.map(issue => ({
      field: Array.isArray(issue.path) ? issue.path.join('.') : '',
      message: issue.message,
      code: issue.code,
    }));
    return sendError(
      res,
      ERROR_CODES.VALIDATION_ERROR,
      'Request validation failed',
      HTTP_STATUS.BAD_REQUEST,
      issues
    );
  }

  // Handle database infrastructure failures gracefully without leaking credentials/internals
  if (isDatabaseConnectionError(err)) {
    captureException(err, {
      requestId: req.id || (req.headers['x-request-id'] as string),
      userId: req.user?.id,
      organizationId: req.orgMember?.organizationId,
      route: req.path,
      method: req.method,
      statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
      extra: { infrastructure: 'database' },
    });

    console.error('[Database Infrastructure Error]', err.name || 'DatabaseError');

    return sendError(
      res,
      ERROR_CODES.SERVICE_UNAVAILABLE,
      'Database service temporarily unavailable',
      HTTP_STATUS.SERVICE_UNAVAILABLE
    );
  }

  // Handle Prisma invalid UUID / PostgreSQL 22P02 invalid input syntax as 400 VALIDATION_ERROR
  const prismaCode = (err as unknown as { code?: string }).code;
  if (
    prismaCode === 'P2023' ||
    (prismaCode === 'P2010' && err.message?.includes('invalid input syntax for type uuid'))
  ) {
    return sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Invalid identifier format', 400);
  }

  // Handle body parser / raw body errors (e.g. malformed JSON, entity too large)
  const errorStatus =
    (err as unknown as { status?: number; statusCode?: number }).statusCode ||
    (err as unknown as { status?: number; statusCode?: number }).status;
  const errorType = (err as unknown as { type?: string }).type;

  if (errorType === 'entity.too.large' || errorStatus === 413) {
    return sendError(res, 'PAYLOAD_TOO_LARGE', 'Request entity too large', 413);
  }

  if (errorType === 'entity.parse.failed' || (errorStatus === 400 && err instanceof SyntaxError)) {
    return sendError(res, 'BAD_REQUEST', 'Malformed JSON payload in request body', 400);
  }

  // Handle unexpected internal server errors (captured to Sentry)
  captureException(err, {
    requestId: req.id || (req.headers['x-request-id'] as string),
    userId: req.user?.id,
    organizationId: req.orgMember?.organizationId,
    route: req.path,
    method: req.method,
    statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
  });

  console.error('[Unhandled Error]', err);
  const isHardenedEnv = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';
  const message = isHardenedEnv ? 'Internal server error' : err.message;

  return sendError(
    res,
    ERROR_CODES.INTERNAL_ERROR,
    message,
    HTTP_STATUS.INTERNAL_SERVER_ERROR,
    env.NODE_ENV === 'development' ? { stack: err.stack } : undefined
  );
};
