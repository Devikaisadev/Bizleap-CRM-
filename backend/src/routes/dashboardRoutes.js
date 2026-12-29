import { Router } from 'express';
import { leadController } from '../controllers/leadController.js';
import { optionalAuthenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.use(optionalAuthenticate);
router.get('/metrics', leadController.dashboardMetrics);

export default router;
