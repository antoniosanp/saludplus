import { Router } from "express";
import { getDoctors, getDoctorById, updateDoctor } from "../controllers/doctor.controller.js";

const router = Router();

router.get("/", getDoctors);
router.get("/:id", getDoctorById);
router.put("/:id", updateDoctor);

export default router;

