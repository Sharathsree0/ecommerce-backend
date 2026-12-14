import express from 'express';
import { getDashboardOverview } from '../controllers/dashboard.controller.js';
import { verifyToken, requireAdmin } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.get('/overview', verifyToken, requireAdmin, getDashboardOverview);

export default router;