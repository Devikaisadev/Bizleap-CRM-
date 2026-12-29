import { integrationService } from '../services/integrationService.js';

export const integrationController = {
  async ingestN8nLead(req, res, next) {
    try {
      const result = await integrationService.ingestN8nLead(req.body);
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      next(err);
    }
  },
};
