import { Router } from 'express';
import patientRoutes from './patient.routes.js';
import doctorRoutes from "./doctor.routes.js"

const router = Router();

router.use('/patients', patientRoutes);
router.use('/doctors',doctorRoutes)

export default router;