import { pool, mongoClient, createTables, migrateCSV, migrateMongoCSV } from '../config/db.js';

export const migrateData = async (req, res) => {
  try {
    const { clearBefore } = req.body || {};
    
    console.log(`🚀 Starting migration... (clearBefore: ${clearBefore})`);
    
    // Ensure tables exist (drop first if clearBefore is true)
    await createTables(clearBefore);
    
    // Migrate to PostgreSQL
    const pgResult = await migrateCSV(clearBefore);
    
    // Migrate to MongoDB
    const mongoResult = await migrateMongoCSV(clearBefore);
    
    res.json({
      ok: true,
      message: "Migration completed successfully",
      result: {
        patients: pgResult.patients,
        doctors: pgResult.doctors,
        insurances: pgResult.insurances,
        appointments: pgResult.appointments,
        histories: mongoResult.histories,
        csvPath: "./simulation_saludplus_data.csv"
      }
    });
    
  } catch (error) {
    console.error("Migration error:", error);
    res.status(500).json({
      ok: false,
      error: error.message || "Error during migration"
    });
  }
};

