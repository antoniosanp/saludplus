import { Router } from 'express';
import { getAllPatients, getPatientById, getPatientHistory } from '../controllers/patient.controller.js';

const router = Router();

router.get('/', getAllPatients);
router.get('/:id', getPatientById);
router.get('/:email/history', getPatientHistory);

export default router;

