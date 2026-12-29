import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { loginSchema, registerSchema } from '../validators/authValidator.js';

const router = Router();

router.post(
  '/register',
  authRateLimiter,
  authenticate,
  authorizeRoles('ADMIN'),
  validateBody(registerSchema),
  authController.register
);
router.post('/login', authRateLimiter, validateBody(loginSchema), authController.login);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);

export default router;

