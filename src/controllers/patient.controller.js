import { pool } from '../config/db.js';
import { mongoClient } from '../config/db.js';

export const getAllPatients = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM patient
      ORDER BY patient_id
    `);

    res.json(result.rows);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error obteniendo pacientes' });
  }
};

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
      return res.status(404).json({ message: "Paciente no encontrado" });
    }

    res.json(result.rows[0]);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error obteniendo paciente" });
  }
};


export const getPatientAppointments = async (req, res) => {
  try {
    const { email } = req.params;

    const db = mongoClient.db("salud_v2");
    const collection = db.collection("historial_pacientes");

    const result = await collection.findOne({ patientEmail: email });

    if (!result) {
      return res.status(404).json({ message: "Paciente no encontrado" });
    }

    res.json(result);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error obteniendo historial" });
  }
};
