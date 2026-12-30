import { Router } from 'express';
import { leadController } from '../controllers/leadController.js';
import { optionalAuthenticate } from '../middleware/authMiddleware.js';
import { validateBody, validateQuery } from '../middleware/validateMiddleware.js';
import {
  createActivitySchema,
  createLeadSchema,
  leadListQuerySchema,
  updateLeadSchema,
} from '../validators/leadValidator.js';

const router = Router();

router.use(optionalAuthenticate);

router.get('/', validateQuery(leadListQuerySchema), leadController.list);
router.get('/:id', leadController.getById);
router.post('/', validateBody(createLeadSchema), leadController.create);
router.patch('/:id', validateBody(updateLeadSchema), leadController.update);
router.post('/:id/activities', validateBody(createActivitySchema), leadController.addActivity);
router.post('/:id/automation/pause', leadController.pauseAutomation);
router.post('/:id/automation/resume', leadController.resumeAutomation);
router.delete('/:id', leadController.remove);

export default router;
