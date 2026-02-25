import { config } from "dotenv";
import { Pool } from "pg";
import fs from "fs"
import csv from "csv-parser"
import { MongoClient } from "mongodb";



config()

export const pool = new Pool({
    connectionString : process.env.DATABASE_URL
})

export const mongoClient = new MongoClient(process.env.MONGO_URL);



export const createTables = async ()=>{
    pool.query(`CREATE TABLE IF NOT EXISTS "appointment" (
	"appointment_id" SERIAL NOT NULL UNIQUE,
  "appointment_code" VARCHAR(20) NOT NULL UNIQUE,
	"appointment_date" DATE NOT NULL,
	"patient_id" INTEGER NOT NULL,
	"doctor_id" INTEGER NOT NULL,
	"treatment_id" INTEGER NOT NULL,
	"amount_paid" DECIMAL NOT NULL,
	PRIMARY KEY("appointment_id")
);




CREATE TABLE IF NOT EXISTS "patient" (
	"patient_id" SERIAL NOT NULL UNIQUE,
	"patient_name" VARCHAR(100) NOT NULL,
	"patient_email" VARCHAR(100) NOT NULL UNIQUE,
	"patient_phone" VARCHAR(20) NOT NULL,
	"patient_address" VARCHAR(255) NOT NULL,
	"insurance_id" INTEGER NOT NULL,
	PRIMARY KEY("patient_id")
);




CREATE TABLE IF NOT EXISTS "doctor" (
	"doctor_id" SERIAL NOT NULL UNIQUE,
	"doctor_name" VARCHAR(100) NOT NULL,
	"doctor_email" VARCHAR(100) NOT NULL UNIQUE,
	"specialty_id" INTEGER NOT NULL,
	PRIMARY KEY("doctor_id")
);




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



ALTER TABLE "patient"
ADD FOREIGN KEY("insurance_id") REFERENCES "insurance_provider"("insurance_id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "appointment"
ADD FOREIGN KEY("patient_id") REFERENCES "patient"("patient_id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "appointment"
ADD FOREIGN KEY("doctor_id") REFERENCES "doctor"("doctor_id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "appointment"
ADD FOREIGN KEY("treatment_id") REFERENCES "treatment"("treatment_id")
ON UPDATE NO ACTION ON DELETE NO ACTION;
ALTER TABLE "doctor"
ADD FOREIGN KEY("specialty_id") REFERENCES "specialty"("specialty_id")
ON UPDATE NO ACTION ON DELETE NO ACTION;`);

  console.log("✅ Tablas creadas correctamente");
}



export const migrateCSV = async () => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const rows = [];

    //  Leer CSV
    await new Promise((resolve, reject) => {
      fs.createReadStream("src/config/simulation_saludplus_data.csv")
        .pipe(csv())
        .on("data", (data) => rows.push(data))
        .on("end", resolve)
        .on("error", reject);
    });
 
    //  Iterar filas
    for (const row of rows) {

      // SPECIALTY
      const specialtyRes = await client.query(
        `INSERT INTO specialty (specialty_name)
         VALUES ($1) 
         ON CONFLICT (specialty_name)
         DO UPDATE SET specialty_name = EXCLUDED.specialty_name
         RETURNING specialty_id`,
        [row.specialty]
      );

      const specialty_id = specialtyRes.rows[0].specialty_id;

      // INSURANCE
      const insuranceRes = await client.query(
        `INSERT INTO insurance_provider (insurance_name, coverage_percentage)
         VALUES ($1, $2)
         ON CONFLICT (insurance_name)
         DO UPDATE SET coverage_percentage = EXCLUDED.coverage_percentage
         RETURNING insurance_id`,
        [row.insurance_provider, row.coverage_percentage]
      );

      const insurance_id = insuranceRes.rows[0].insurance_id;

      // TREATMENT
      const treatmentRes = await client.query(
        `INSERT INTO treatment (treatment_code, treatment_name, treatment_cost)
         VALUES ($1, $2, $3)
         ON CONFLICT (treatment_code)
         DO UPDATE SET treatment_name = EXCLUDED.treatment_name
         RETURNING treatment_id`,
        [
          row.treatment_code,
          row.treatment_description,
          row.treatment_cost
        ]
      );

      const treatment_id = treatmentRes.rows[0].treatment_id;

      // DOCTOR
      const doctorRes = await client.query(
        `INSERT INTO doctor (doctor_name, doctor_email, specialty_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (doctor_email)
         DO UPDATE SET doctor_name = EXCLUDED.doctor_name
         RETURNING doctor_id`,
        [
          row.doctor_name,
          row.doctor_email,
          specialty_id
        ]
      );

      const doctor_id = doctorRes.rows[0].doctor_id;

      // PATIENT
      const patientRes = await client.query(
        `INSERT INTO patient
         (patient_name, patient_email, patient_phone, patient_address, insurance_id)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (patient_email)
         DO UPDATE SET patient_name = EXCLUDED.patient_name
         RETURNING patient_id`,
        [
          row.patient_name,
          row.patient_email,
          row.patient_phone,
          row.patient_address,
          insurance_id
        ]
      );

      const patient_id = patientRes.rows[0].patient_id;

      // APPOINTMENT 
      await client.query(
        `INSERT INTO appointment
         (appointment_code,appointment_date, patient_id, doctor_id, treatment_id, amount_paid)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          row.appointment_id,
          row.appointment_date,
          patient_id,
          doctor_id,
          treatment_id,
          row.amount_paid
        ]
      );
    }

    await client.query("COMMIT");
    console.log("✅ Migración completada");

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("❌ Error en migración:", error.message);
  } finally {
    client.release();
  }
};

export const migrateMongoCSV = async () => {
  let client;
  
  try {
    client = await mongoClient.connect();
    const db = client.db("salud_v2");
    const collection = db.collection("historial_pacientes");

    // Crear índice único
    await collection.createIndex(
      { patientEmail: 1 },
      { unique: true }
    );
    await collection.deleteMany({});
    const rows = [];

    await new Promise((resolve, reject) => {
      fs.createReadStream("src/config/simulation_saludplus_data.csv")
        .pipe(csv())
        .on("data", (data) => rows.push(data))
        .on("end", resolve)
        .on("error", reject);
    });

    for (const row of rows) {
      await collection.updateOne(
        { patientEmail: row.patient_email },
        {
          $setOnInsert: {
            patientEmail: row.patient_email,
            patientName: row.patient_name
          },
          $push: {
            appointments: {
              appointmentId: row.appointment_code,
              date: row.appointment_date,
              doctorName: row.doctor_name,
              doctorEmail: row.doctor_email,
              specialty: row.specialty,
              treatmentCode: row.treatment_code,
              treatmentDescription: row.treatment_description,
              treatmentCost: Number(row.treatment_cost),
              insuranceProvider: row.insurance_provider,
              coveragePercentage: Number(row.coverage_percentage),
              amountPaid: Number(row.amount_paid)
            }
          }
        },
        { upsert: true }
      );
    }

    console.log("✅ Migración Mongo completada");

  } catch (error) {
    console.error("❌ Error en migración Mongo:", error.message);
  } finally {
    if (client) await client.close();
  }
};

export const connectDatabases = async () => {
  try {
    // Postgres
    const client = await pool.connect();
    await client.query("SELECT 1");
    client.release();
    console.log("✅ Postgres conectado");

    // Mongo
    await mongoClient.connect();
    console.log("✅ Mongo conectado");

  } catch (error) {
    console.error("❌ Error conectando bases:", error.message);
    throw error;
  }
};