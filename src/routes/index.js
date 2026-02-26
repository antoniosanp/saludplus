import { Router } from 'express';
import patientRoutes from './patient.routes.js';
import doctorRoutes from "./doctor.routes.js";
import migrationRoutes from "./migration.routes.js";
import reportRoutes from "./report.routes.js";

const router = Router();

router.use('/patients', patientRoutes);
router.use('/doctors', doctorRoutes);
router.use('/simulacro', migrationRoutes);
router.use('/reports', reportRoutes);

export default router;

