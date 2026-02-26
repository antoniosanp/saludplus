import { Router } from 'express';
import { getRevenueReport } from '../controllers/report.controller.js';

const router = Router();

router.get('/revenue', getRevenueReport);

export default router;

