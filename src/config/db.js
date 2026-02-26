import { config } from "dotenv";
import { Pool } from "pg";
import fs from "fs";
import csv from "csv-parser";
import { MongoClient } from "mongodb";

config();

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://user:password@localhost:5432/saludplus"
});

export const mongoClient = new MongoClient(process.env.MONGO_URI || "mongodb://localhost:27017");

// Connect to MongoDB on module load
mongoClient.connect().then(() => {
  console.log("✅ Connected to MongoDB");
}).catch(err => {
  console.error("❌ MongoDB connection error:", err);
});

export const createTables = async (dropFirst = false) => {
  // Drop existing tables if requested (for fresh schema)
  if (dropFirst) {
    try {
      await pool.query('DROP TABLE IF EXISTS appointment CASCADE');
      await pool.query('DROP TABLE IF EXISTS doctor CASCADE');
      await pool.query('DROP TABLE IF EXISTS patient CASCADE');
      await pool.query('DROP TABLE IF EXISTS specialty CASCADE');
      await pool.query('DROP TABLE IF EXISTS treatment CASCADE');
      await pool.query('DROP TABLE IF EXISTS insurance_provider CASCADE');
      console.log("🗑️ Old tables dropped");
    } catch (e) {
      console.log("No existing tables to drop");
    }
  }
  
  // First, create all tables without foreign keys
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "specialty" (
      "specialty_id" SERIAL NOT NULL UNIQUE,
      "specialty_name" VARCHAR(100) NOT NULL UNIQUE,
      PRIMARY KEY("specialty_id")
    );

    CREATE TABLE IF NOT EXISTS "treatment" (
      "treatment_id" SERIAL NOT NULL UNIQUE,
      "treatment_code" VARCHAR(100) NOT NULL UNIQUE,
      "treatment_name" VARCHAR(100) NOT NULL,
      "treatment_cost" DECIMAL NOT NULL,
      PRIMARY KEY("treatment_id")
    );

    CREATE TABLE IF NOT EXISTS "insurance_provider" (
      "insurance_id" SERIAL NOT NULL UNIQUE,
      "insurance_name" VARCHAR(100) NOT NULL UNIQUE,
      "coverage_percentage" INTEGER NOT NULL,
      PRIMARY KEY("insurance_id")
    );

    CREATE TABLE IF NOT EXISTS "patient" (
      "patient_id" SERIAL NOT NULL UNIQUE,
      "patient_name" VARCHAR(100) NOT NULL,
      "patient_email" VARCHAR(100) NOT NULL UNIQUE,
      "patient_phone" VARCHAR(20) NOT NULL,
      "patient_address" VARCHAR(255) NOT NULL,
      PRIMARY KEY("patient_id")
    );

    CREATE TABLE IF NOT EXISTS "doctor" (
      "doctor_id" SERIAL NOT NULL UNIQUE,
      "doctor_name" VARCHAR(100) NOT NULL,
      "doctor_email" VARCHAR(100) NOT NULL UNIQUE,
      "specialty_id" INTEGER NOT NULL,
      PRIMARY KEY("doctor_id")
    );

    CREATE TABLE IF NOT EXISTS "appointment" (
      "appointment_id" SERIAL NOT NULL UNIQUE,
      "appointment_date" DATE NOT NULL,
      "patient_id" INTEGER NOT NULL,
      "doctor_id" INTEGER NOT NULL,
      "treatment_id" INTEGER NOT NULL,
      "amount_paid" DECIMAL NOT NULL,
      "appointment_code" VARCHAR(20) NOT NULL UNIQUE,
      "insurance_id" INTEGER NOT NULL,
      PRIMARY KEY("appointment_id")
    );
  `);

  // Now add foreign keys (if they don't exist)
  try {
    await pool.query(`
      ALTER TABLE "doctor" ADD FOREIGN KEY("specialty_id") REFERENCES "specialty"("specialty_id");
    `);
  } catch (e) {
    // Foreign key may already exist
  }

  try {
    await pool.query(`
      ALTER TABLE "appointment" ADD FOREIGN KEY("patient_id") REFERENCES "patient"("patient_id");
    `);
  } catch (e) {}

  try {
    await pool.query(`
      ALTER TABLE "appointment" ADD FOREIGN KEY("doctor_id") REFERENCES "doctor"("doctor_id");
    `);
  } catch (e) {}

  try {
    await pool.query(`
      ALTER TABLE "appointment" ADD FOREIGN KEY("treatment_id") REFERENCES "treatment"("treatment_id");
    `);
  } catch (e) {}

  try {
    await pool.query(`
      ALTER TABLE "appointment" ADD FOREIGN KEY("insurance_id") REFERENCES "insurance_provider"("insurance_id");
    `);
  } catch (e) {}

  console.log("✅ Tables created/verified");
};

// Helper to parse CSV
const parseCSV = (filePath) => {
  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results))
      .on('error', reject);
  });
};

export const migrateCSV = async (clearBefore = false) => {
  const csvPath = './simulation_saludplus_data.csv';
  
  try {
    // Clear tables if requested
    if (clearBefore) {
      await pool.query('DELETE FROM appointment');
      await pool.query('DELETE FROM patient');
      await pool.query('DELETE FROM doctor');
      await pool.query('DELETE FROM specialty');
      await pool.query('DELETE FROM treatment');
      await pool.query('DELETE FROM insurance_provider');
      console.log("🗑️ Tables cleared");
    }

    // Parse CSV
    const data = await parseCSV(csvPath);
    console.log(`📄 Loaded ${data.length} rows from CSV`);

    // Get unique values for normalization
    const specialties = [...new Set(data.map(r => r.specialty))];
    const treatments = [...new Set(data.map(r => ({ code: r.treatment_code, description: r.treatment_description, cost: parseFloat(r.treatment_cost) })))];
    const insurances = [...new Set(data.map(r => ({ name: r.insurance_provider, coverage: parseInt(r.coverage_percentage) })))];
    const doctors = [...new Set(data.map(r => ({ name: r.doctor_name, email: r.doctor_email, specialty: r.specialty })))];
    const patients = [...new Set(data.map(r => ({ name: r.patient_name, email: r.patient_email, phone: r.patient_phone, address: r.patient_address })))];

    // Insert specialties
    for (const spec of specialties) {
      await pool.query(
        `INSERT INTO specialty (specialty_name) VALUES ($1) ON CONFLICT (specialty_name) DO NOTHING`,
        [spec]
      );
    }

    // Insert treatments
    for (const tr of treatments) {
      await pool.query(
        `INSERT INTO treatment (treatment_code, treatment_name, treatment_cost) VALUES ($1, $2, $3) ON CONFLICT (treatment_code) DO NOTHING`,
        [tr.code, tr.description, tr.cost]
      );
    }

    // Insert insurances
    for (const ins of insurances) {
      await pool.query(
        `INSERT INTO insurance_provider (insurance_name, coverage_percentage) VALUES ($1, $2) ON CONFLICT (insurance_name) DO NOTHING`,
        [ins.name, ins.coverage]
      );
    }

    // Insert doctors with specialty_id
    for (const doc of doctors) {
      const specResult = await pool.query(`SELECT specialty_id FROM specialty WHERE specialty_name = $1`, [doc.specialty]);
      if (specResult.rows.length > 0) {
        await pool.query(
          `INSERT INTO doctor (doctor_name, doctor_email, specialty_id) VALUES ($1, $2, $3) ON CONFLICT (doctor_email) DO NOTHING`,
          [doc.name, doc.email, specResult.rows[0].specialty_id]
        );
      }
    }

    // Insert patients
    for (const pat of patients) {
      await pool.query(
        `INSERT INTO patient (patient_name, patient_email, patient_phone, patient_address) VALUES ($1, $2, $3, $4) ON CONFLICT (patient_email) DO NOTHING`,
        [pat.name, pat.email, pat.phone, pat.address]
      );
    }

    // Insert appointments
    for (const row of data) {
      // Get IDs
      const patResult = await pool.query(`SELECT patient_id FROM patient WHERE patient_email = $1`, [row.patient_email]);
      const docResult = await pool.query(`SELECT doctor_id FROM doctor WHERE doctor_email = $1`, [row.doctor_email]);
      const trResult = await pool.query(`SELECT treatment_id FROM treatment WHERE treatment_code = $1`, [row.treatment_code]);
      const insResult = await pool.query(`SELECT insurance_id FROM insurance_provider WHERE insurance_name = $1`, [row.insurance_provider]);

      if (patResult.rows.length > 0 && docResult.rows.length > 0 && trResult.rows.length > 0 && insResult.rows.length > 0) {
        await pool.query(
          `INSERT INTO appointment (appointment_date, patient_id, doctor_id, treatment_id, amount_paid, appointment_code, insurance_id) 
           VALUES ($1, $2, $3, $4, $5, $6, $7) 
           ON CONFLICT (appointment_code) DO NOTHING`,
          [
            row.appointment_date,
            patResult.rows[0].patient_id,
            docResult.rows[0].doctor_id,
            trResult.rows[0].treatment_id,
            parseFloat(row.amount_paid),
            row.appointment_id,
            insResult.rows[0].insurance_id
          ]
        );
      }
    }

    // Get final counts
    const patientCount = (await pool.query('SELECT COUNT(*) FROM patient')).rows[0].count;
    const doctorCount = (await pool.query('SELECT COUNT(*) FROM doctor')).rows[0].count;
    const insuranceCount = (await pool.query('SELECT COUNT(*) FROM insurance_provider')).rows[0].count;
    const appointmentCount = (await pool.query('SELECT COUNT(*) FROM appointment')).rows[0].count;

    console.log(`✅ PostgreSQL migration complete: ${patientCount} patients, ${doctorCount} doctors, ${insurances.length} insurances, ${appointmentCount} appointments`);

    return {
      patients: parseInt(patientCount),
      doctors: parseInt(doctorCount),
      insurances: parseInt(insuranceCount),
      appointments: parseInt(appointmentCount)
    };

  } catch (error) {
    console.error("❌ Error in migrateCSV:", error);
    throw error;
  }
};

export const migrateMongoCSV = async (clearBefore = false) => {
  const csvPath = './simulation_saludplus_data.csv';

  try {
    const db = mongoClient.db("salud_v2");
    const collection = db.collection("historial_pacientes");

    // Clear collection if requested
    if (clearBefore) {
      await collection.deleteMany({});
      console.log("🗑️ MongoDB collection cleared");
    }

    // Parse CSV
    const data = await parseCSV(csvPath);

    // Group appointments by patient
    const patientMap = new Map();

    for (const row of data) {
      const patientEmail = row.patient_email;
      
      if (!patientMap.has(patientEmail)) {
        patientMap.set(patientEmail, {
          patientEmail: patientEmail,
          patientName: row.patient_name,
          patientPhone: row.patient_phone,
          patientAddress: row.patient_address,
          appointments: []
        });
      }

      const patient = patientMap.get(patientEmail);
      
      // Check if appointment already exists to avoid duplicates
      const exists = patient.appointments.some(apt => apt.appointmentCode === row.appointment_id);
      
      if (!exists) {
        patient.appointments.push({
          appointmentCode: row.appointment_id,
          date: row.appointment_date,
          doctorName: row.doctor_name,
          doctorEmail: row.doctor_email,
          specialty: row.specialty,
          treatmentCode: row.treatment_code,
          treatmentDescription: row.treatment_description,
          treatmentCost: parseFloat(row.treatment_cost),
          insuranceProvider: row.insurance_provider,
          coveragePercentage: parseInt(row.coverage_percentage),
          amountPaid: parseFloat(row.amount_paid)
        });
      }
    }

    // Upsert each patient's document
    for (const [email, patientData] of patientMap) {
      await collection.updateOne(
        { patientEmail: email },
        { $set: patientData },
        { upsert: true }
      );
    }

    const historyCount = await collection.countDocuments();
    console.log(`✅ MongoDB migration complete: ${historyCount} patient histories`);

    return { histories: historyCount };

  } catch (error) {
    console.error("❌ Error in migrateMongoCSV:", error);
    throw error;
  }
};

