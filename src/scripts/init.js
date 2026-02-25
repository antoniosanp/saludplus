import { config } from "dotenv";
import { createTables, migrateCSV, migrateMongoCSV, pool, mongoClient } from "../config/db.js";

config();

const init = async () => {
  try {
    console.log("🚀 Iniciando proceso de inicialización...");

    // PostgreSQL
    await createTables();
    await migrateCSV();

    // MongoDB
    await migrateMongoCSV();

    console.log("✅ Inicialización completa (PostgreSQL + MongoDB)");

  } catch (error) {
    console.error("❌ Error en inicialización:", error.message);
  } finally {
    // Cerrar conexiones
    await pool.end();
    await mongoClient.close();

    process.exit(0);
  }
};

init();