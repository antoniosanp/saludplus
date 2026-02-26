import { pool } from "../config/db.js";

export const getDoctors = async (req, res) => {
  try {
    const { specialty } = req.query;

    let query = `
      SELECT doctor.*, specialty.specialty_name
      FROM doctor
      INNER JOIN specialty 
        ON doctor.specialty_id = specialty.specialty_id
    `;

    let values = [];

    if (specialty) {
      query += ` WHERE specialty.specialty_name = $1`;
      values.push(specialty);
    }

    const response = await pool.query(query, values);

    res.json(response.rows);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error obteniendo doctores" });
  }
};


export const updateDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, specialty_id } = req.body;

    if (!name || !email || !specialty_id) {
      return res.status(400).json({ message: "Faltan datos" });
    }

    const result = await pool.query(
      `UPDATE doctor
       SET doctor_name = ($1),
           doctor_email = ($2),
           specialty_id = ($3)
       WHERE doctor_id = ($4)
       RETURNING *`,
      [name, email, specialty_id, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Doctor no encontrado" });
    }

    res.json(result.rows[0]);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error actualizando doctor" });
  }
};