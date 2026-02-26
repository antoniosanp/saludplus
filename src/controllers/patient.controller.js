import { pool } from '../config/db.js';
import { mongoClient } from '../config/db.js';

// Get all patients
export const getAllPatients = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM patient
      ORDER BY patient_id
    `);

    res.json({ ok: true, patients: result.rows });

  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: 'Error obtaining patients' });
  }
};

// Get patient by ID
export const getPatientById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT 
        patient_id,
        patient_name,
        patient_email,
        patient_phone,
        patient_address
       FROM patient
       WHERE patient_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Patient not found" });
    }

    res.json({ ok: true, patient: result.rows[0] });

  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: "Error obtaining patient" });
  }
};

// Get patient history by email
export const getPatientHistory = async (req, res) => {
  try {
    const { email } = req.params;

    const db = mongoClient.db("salud_v2");
    const collection = db.collection("historial_pacientes");

    const result = await collection.findOne({ patientEmail: email });

    if (!result) {
      return res.status(404).json({ 
        ok: false, 
        error: "Patient not found" 
      });
    }

    // Format appointments according to spec
    const appointments = result.appointments.map(apt => ({
      appointmentId: apt.appointmentCode,
      date: apt.date,
      doctorName: apt.doctorName,
      doctorEmail: apt.doctorEmail,
      specialty: apt.specialty,
      treatmentCode: apt.treatmentCode,
      treatmentDescription: apt.treatmentDescription,
      treatmentCost: apt.treatmentCost,
      insuranceProvider: apt.insuranceProvider,
      coveragePercentage: apt.coveragePercentage,
      amountPaid: apt.amountPaid
    }));

    // Calculate summary statistics
    const totalAppointments = appointments.length;
    const totalSpent = appointments.reduce((sum, apt) => sum + apt.amountPaid, 0);
    
    // Find most frequent specialty
    const specialtyCount = {};
    appointments.forEach(apt => {
      specialtyCount[apt.specialty] = (specialtyCount[apt.specialty] || 0) + 1;
    });
    const mostFrequentSpecialty = Object.keys(specialtyCount).reduce(
      (a, b) => specialtyCount[a] > specialtyCount[b] ? a : b, 
      ''
    );

    res.json({
      ok: true,
      patient: {
        email: result.patientEmail,
        name: result.patientName
      },
      appointments,
      summary: {
        totalAppointments,
        totalSpent,
        mostFrequentSpecialty
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: "Error obtaining patient history" });
  }
};

// Alias for backward compatibility
export const getPatientAppointments = getPatientHistory;

