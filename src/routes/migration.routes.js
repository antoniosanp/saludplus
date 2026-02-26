import { Router } from 'express';
import { migrateData } from '../controllers/migration.controller.js';

const router = Router();

router.post('/migrate', migrateData);

export default router;

