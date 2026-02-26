import { pool, mongoClient } from '../config/db.js';

// Get all doctors with optional specialty filter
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

    // Format response according to spec
    const doctors = response.rows.map(row => ({
      id: row.doctor_id,
      name: row.doctor_name,
      email: row.doctor_email,
      specialty: row.specialty_name
    }));

    res.json({ ok: true, doctors });

  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: "Error obtaining doctors" });
  }
};

// Get doctor by ID
export const getDoctorById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT doctor.*, specialty.specialty_name, specialty.specialty_id
      FROM doctor
      INNER JOIN specialty 
        ON doctor.specialty_id = specialty.specialty_id
      WHERE doctor.doctor_id = $1
    `;

    const response = await pool.query(query, [id]);

    if (response.rows.length === 0) {
      return res.status(404).json({ 
        ok: false, 
        error: "Doctor not found" 
      });
    }

    const row = response.rows[0];

    res.json({
      ok: true,
      doctor: {
        id: row.doctor_id,
        name: row.doctor_name,
        email: row.doctor_email,
        specialty: row.specialty_name,
        createdAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: "Error obtaining doctor" });
  }
};

// Update doctor and propagate changes to MongoDB
export const updateDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, specialty } = req.body;

    if (!name || !email || !specialty) {
      return res.status(400).json({ 
        ok: false, 
        error: "Missing required fields: name, email, specialty" 
      });
    }

    // First, get the current doctor data
    const currentDoctor = await pool.query(
      `SELECT * FROM doctor WHERE doctor_id = $1`,
      [id]
    );

    if (currentDoctor.rows.length === 0) {
      return res.status(404).json({ 
        ok: false, 
        error: "Doctor not found" 
      });
    }

    // Get specialty ID from name
    const specialtyResult = await pool.query(
      `SELECT specialty_id FROM specialty WHERE specialty_name = $1`,
      [specialty]
    );

    if (specialtyResult.rows.length === 0) {
      return res.status(400).json({ 
        ok: false, 
        error: "Specialty not found" 
      });
    }

    // Update doctor in PostgreSQL
    const result = await pool.query(
      `UPDATE doctor
       SET doctor_name = $1,
           doctor_email = $2,
           specialty_id = $3
       WHERE doctor_id = $4
       RETURNING *`,
      [name, email, specialtyResult.rows[0].specialty_id, id]
    );

    const updatedDoctor = result.rows[0];

    // Propagate changes to MongoDB patient histories
    // When doctor email or name changes, update all related patient histories
    const mongoDb = mongoClient.db("salud_v2");
    const historyCollection = mongoDb.collection("historial_pacientes");

    const oldEmail = currentDoctor.rows[0].doctor_email;
    const oldName = currentDoctor.rows[0].doctor_name;

    // Update doctor info in all appointments across all patient histories
    if (email !== oldEmail || name !== oldName) {
      // Update all documents that contain this doctor
      await historyCollection.updateMany(
        { "appointments.doctorEmail": oldEmail },
        {
          $set: {
            "appointments.$[elem].doctorEmail": email,
            "appointments.$[elem].doctorName": name
          }
        },
        {
          arrayFilters: [{ "elem.doctorEmail": oldEmail }]
        }
      );

      // Also update by name if email changed
      if (email !== oldEmail) {
        await historyCollection.updateMany(
          { "appointments.doctorName": oldName },
          {
            $set: {
              "appointments.$[elem].doctorEmail": email
            }
          },
          {
            arrayFilters: [{ "elem.doctorName": oldName }]
          }
        );
      }
    }

    res.json({
      ok: true,
      message: "Doctor updated successfully",
      doctor: {
        id: updatedDoctor.doctor_id,
        name: updatedDoctor.doctor_name,
        email: updatedDoctor.doctor_email,
        specialty: specialty
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: "Error updating doctor" });
  }
};

