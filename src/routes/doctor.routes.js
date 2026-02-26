import { Router } from "express";
import { getDoctors, updateDoctor } from "../controllers/doctor.controller.js";

const router = Router()

router.get("/",getDoctors)
router.put("/:id", updateDoctor)

export default router