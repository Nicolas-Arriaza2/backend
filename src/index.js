import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.js';
import resumenRouter from './routes/resumen.js';
import emprendimientosRouter from './routes/emprendimientos.js';
import dashboardRouter from './routes/dashboard.js';
import proveedoresRouter from './routes/proveedores.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: process.env.NODE_ENV === 'production' ? process.env.CORS_ORIGIN : '*' }));
app.use(express.json());

app.use('/health', healthRouter);
app.use('/dashboard', dashboardRouter);
app.use('/resumen', resumenRouter);
app.use('/emprendimientos', emprendimientosRouter);
app.use('/proveedores', proveedoresRouter);

app.listen(PORT, () => {
  console.log(`🚀 Backend Aprendalia corriendo en http://localhost:${PORT}`);
});
