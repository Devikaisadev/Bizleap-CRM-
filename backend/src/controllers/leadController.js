import { leadService } from '../services/leadService.js';

export const leadController = {
  async list(req, res, next) {
    try {
      const result = await leadService.listLeads(req.validatedQuery || req.query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const lead = await leadService.getLeadById(req.params.id);
      res.status(200).json(lead);
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const lead = await leadService.createLead(req.body, req.user);
      res.status(201).json(lead);
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const lead = await leadService.updateLead(req.params.id, req.body, req.user);
      res.status(200).json(lead);
    } catch (err) {
      next(err);
    }
  },

  async addActivity(req, res, next) {
    try {
      const lead = await leadService.addLeadActivity(req.params.id, req.body, req.user);
      res.status(201).json(lead);
    } catch (err) {
      next(err);
    }
  },

  async pauseAutomation(req, res, next) {
    try {
      const lead = await leadService.pauseAutomation(req.params.id, req.user);
      res.status(200).json(lead);
    } catch (err) {
      next(err);
    }
  },

  async resumeAutomation(req, res, next) {
    try {
      const lead = await leadService.resumeAutomation(req.params.id, req.user);
      res.status(200).json(lead);
    } catch (err) {
      next(err);
    }
  },

  async dashboardMetrics(_req, res, next) {
    try {
      const metrics = await leadService.getDashboardMetrics();
      res.status(200).json(metrics);
    } catch (err) {
      next(err);
    }
  },

  async remove(req, res, next) {
    try {
      const result = await leadService.deleteLead(req.params.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },
};

