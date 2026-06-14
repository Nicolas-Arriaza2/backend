import { Router } from 'express';
import pool from '../db.js';

const router = Router();

router.get('/stats', async (_req, res) => {
  try {
    const [
      emprendimientosCount,
      cohortesActivasCount,
      tareasVencidasCount,
      resumenesCount,
      ejesPromedio,
    ] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total FROM emprendimientos'),
      pool.query("SELECT COUNT(*)::int AS total FROM cohortes WHERE estado = 'activa'"),
      pool.query("SELECT COUNT(*)::int AS total FROM tareas WHERE estado <> 'completada' AND fecha_limite IS NOT NULL AND fecha_limite < CURRENT_DATE"),
      pool.query('SELECT COUNT(*)::int AS total FROM resumenes'),
      pool.query(
        `SELECT eje, COALESCE(ROUND(AVG(progreso))::int, 0) AS promedio
         FROM avance_ejes
         GROUP BY eje
         ORDER BY eje`
      ),
    ]);

    res.json({
      stats: {
        emprendimientos: emprendimientosCount.rows[0].total,
        cohortes_activas: cohortesActivasCount.rows[0].total,
        tareas_vencidas: tareasVencidasCount.rows[0].total,
        resumenes_generados: resumenesCount.rows[0].total,
      },
      ejes: ejesPromedio.rows,
    });
  } catch (err) {
    console.error('[GET /dashboard/stats]', err.message);
    res.status(500).json({ error: 'No se pudo cargar el dashboard' });
  }
});

export default router;
