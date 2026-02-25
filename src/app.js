import express from 'express';
import cors from "cors"
import routes from './routes/index.js';

const app = express();

// Middleware para recibir JSON
app.use(express.json());
// para peticioneds de otros origenes
app.use(cors())

// Ruta de prueba
app.use("/api", routes)

export default app;

