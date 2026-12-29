import { Router } from 'express';
import { integrationController } from '../controllers/integrationController.js';
import { verifyN8nSecret } from '../middleware/integrationAuthMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { n8nLeadIngestSchema } from '../validators/integrationValidator.js';

const router = Router();

router.post(
  '/n8n/leads',
  verifyN8nSecret,
  validateBody(n8nLeadIngestSchema),
  integrationController.ingestN8nLead
);

export default router;
