import { describe, it, expect, vi } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ERROR_CODES, HTTP_STATUS } from '@taskflow/shared';
import { errorHandler, isZodError } from '../middleware/errorHandler.js';

function createMockRes() {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

describe('errorHandler cross-workspace ZodError handling', () => {
  const req = {
    path: '/api/v1/test',
    method: 'POST',
    headers: {},
  } as unknown as Request;
  const next = vi.fn() as unknown as NextFunction;

  it('returns 400 VALIDATION_ERROR for native ZodError instances', () => {
    const res = createMockRes();
    const zodErr = new ZodError([
      {
        code: 'unrecognized_keys',
        keys: ['invalidKey'],
        path: [],
        message: "Unrecognized key(s) in object: 'invalidKey'",
      },
    ]);

    errorHandler(zodErr, req, res, next);

    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.BAD_REQUEST);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Request validation failed',
          details: [
            {
              field: '',
              message: "Unrecognized key(s) in object: 'invalidKey'",
              code: 'unrecognized_keys',
            },
          ],
        }),
      })
    );
  });

  it('returns 400 VALIDATION_ERROR for cross-package ZodError objects not instanceof local ZodError', () => {
    const res = createMockRes();
    const crossPackageZodError = Object.assign(new Error('Validation error'), {
      name: 'ZodError',
      issues: [
        {
          code: 'unrecognized_keys',
          path: ['body', 'invalidKey'],
          message: "Unrecognized key(s) in object: 'invalidKey'",
        },
      ],
    });

    expect(crossPackageZodError instanceof ZodError).toBe(false);
    expect(isZodError(crossPackageZodError)).toBe(true);

    errorHandler(crossPackageZodError, req, res, next);

    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.BAD_REQUEST);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: ERROR_CODES.VALIDATION_ERROR,
          details: [
            {
              field: 'body.invalidKey',
              message: "Unrecognized key(s) in object: 'invalidKey'",
              code: 'unrecognized_keys',
            },
          ],
        }),
      })
    );
  });
});
