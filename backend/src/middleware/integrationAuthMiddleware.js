import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export function verifyN8nSecret(req, _res, next) {
  const configuredSecret = process.env.N8N_WEBHOOK_SECRET || env.N8N_WEBHOOK_SECRET;
  if (!configuredSecret) {
    return next(
      new AppError(
        'n8n integration secret is not configured on the server.',
        503,
        'INTEGRATION_NOT_CONFIGURED'
      )
    );
  }

  const provided = req.headers['x-n8n-secret'];
  if (typeof provided !== 'string' || !provided) {
    return next(
      new AppError('Missing x-n8n-secret header.', 401, 'INVALID_INTEGRATION_SECRET')
    );
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(configuredSecret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(
      new AppError('Invalid integration secret.', 401, 'INVALID_INTEGRATION_SECRET')
    );
  }

  return next();
}
