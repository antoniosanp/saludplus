import { Router } from 'express';
import { getAllPatients } from '../controllers/patient.controller.js';
import { getPatientById } from '../controllers/patient.controller.js';
import { getPatientAppointments } from '../controllers/patient.controller.js';

const router = Router();

router.get('/', getAllPatients);
router.get('/:id', getPatientById);
router.get('/by-email/:email', getPatientAppointments);
export default router;