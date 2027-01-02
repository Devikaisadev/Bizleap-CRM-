import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

export function notFoundHandler(_req, _res, next) {
  next(new AppError('Endpoint not found.', 404, 'NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      message: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      message: err.issues[0]?.message || 'Validation failed.',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  if (err?.code === 'P2002') {
    return res.status(409).json({
      message: 'A record with this unique value already exists.',
      code: 'CONFLICT',
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({
      message: 'Requested record was not found.',
      code: 'NOT_FOUND',
    });
  }

  const dbConnectionCodes = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024']);
  if (
    err?.name === 'PrismaClientInitializationError' ||
    dbConnectionCodes.has(err?.code)
  ) {
    return res.status(503).json({
      message: 'Database service is temporarily unavailable.',
      code: 'DATABASE_UNAVAILABLE',
    });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled API error:', err?.message || 'Unknown error');
  }

  return res.status(500).json({
    message: 'Internal server error.',
    code: 'INTERNAL_ERROR',
  });
}

