import { Router } from 'express';
import pool from '../db.js';

const router = Router();

// GET /emprendimientos
router.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT e.id, e.nombre, e.descripcion, e.estado, e.contacto_email,
              c.nombre AS cohorte,
              m.nombre AS mentor
       FROM emprendimientos e
       LEFT JOIN cohortes c ON c.id = e.cohorte_id
       LEFT JOIN usuarios m ON m.id = e.mentor_id
       ORDER BY e.created_at DESC`
    );

    res.json({ emprendimientos: rows });
  } catch (err) {
    console.error('[GET /emprendimientos]', err.message);
    res.status(500).json({ error: 'No se pudieron cargar los emprendimientos' });
  }
});

// GET /emprendimientos/:id
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const [empResult, ejesResult, tareasResult, sesionesResult, canvasesResult] = await Promise.all([
      pool.query('SELECT * FROM emprendimientos WHERE id = $1', [id]),
      pool.query('SELECT * FROM avance_ejes WHERE emprendimiento_id = $1 ORDER BY eje', [id]),
      pool.query('SELECT * FROM tareas WHERE emprendimiento_id = $1 ORDER BY fecha_limite ASC NULLS LAST, created_at DESC', [id]),
      pool.query('SELECT * FROM sesiones WHERE emprendimiento_id = $1 ORDER BY fecha DESC LIMIT 10', [id]),
      pool.query('SELECT tipo, contenido, updated_at FROM canvases WHERE emprendimiento_id = $1', [id]),
    ]);

    if (empResult.rows.length === 0) {
      return res.status(404).json({ error: 'Emprendimiento no encontrado' });
    }

    res.json({
      emprendimiento: empResult.rows[0],
      ejes: ejesResult.rows,
      tareas: tareasResult.rows,
      sesiones: sesionesResult.rows,
      canvases: canvasesResult.rows,
    });
  } catch (err) {
    console.error('[GET /emprendimientos/:id]', err.message);
    res.status(500).json({ error: 'No se pudo cargar el detalle del emprendimiento' });
  }
});

// POST /emprendimientos/:id/sesiones
router.post('/:id/sesiones', async (req, res) => {
  const { id: emprendimientoId } = req.params;
  const { mentor_id = null, fecha = null, notas = '' } = req.body;

  try {
    const empr = await pool.query('SELECT id FROM emprendimientos WHERE id = $1', [emprendimientoId]);
    if (empr.rows.length === 0) {
      return res.status(404).json({ error: 'Emprendimiento no encontrado' });
    }

    const { rows } = await pool.query(
      `INSERT INTO sesiones (emprendimiento_id, mentor_id, fecha, notas)
       VALUES ($1, $2, COALESCE($3::timestamptz, NOW()), $4)
       RETURNING *`,
      [emprendimientoId, mentor_id, fecha, notas]
    );

    res.status(201).json({ sesion: rows[0] });
  } catch (err) {
    console.error('[POST /emprendimientos/:id/sesiones]', err.message);
    res.status(500).json({ error: 'No se pudo crear la sesion' });
  }
});

// GET /emprendimientos/:id/canvases/:tipo
router.get('/:id/canvases/:tipo', async (req, res) => {
  const { id: emprendimientoId, tipo } = req.params;
  const tiposValidos = ['empathy', 'bmc', 'vpc', 'arbol'];

  if (!tiposValidos.includes(tipo)) {
    return res.status(400).json({ error: 'Tipo de canvas invalido' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, emprendimiento_id, tipo, contenido, updated_at
       FROM canvases
       WHERE emprendimiento_id = $1 AND tipo = $2`,
      [emprendimientoId, tipo]
    );

    if (rows.length === 0) {
      return res.json({ canvas: { emprendimiento_id: emprendimientoId, tipo, contenido: {} } });
    }

    res.json({ canvas: rows[0] });
  } catch (err) {
    console.error('[GET /emprendimientos/:id/canvases/:tipo]', err.message);
    res.status(500).json({ error: 'No se pudo cargar el canvas' });
  }
});

// PUT /emprendimientos/:id/canvases/:tipo
router.put('/:id/canvases/:tipo', async (req, res) => {
  const { id: emprendimientoId, tipo } = req.params;
  const { contenido = {} } = req.body;
  const tiposValidos = ['empathy', 'bmc', 'vpc', 'arbol'];

  if (!tiposValidos.includes(tipo)) {
    return res.status(400).json({ error: 'Tipo de canvas invalido' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO canvases (emprendimiento_id, tipo, contenido, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (emprendimiento_id, tipo)
       DO UPDATE SET contenido = EXCLUDED.contenido, updated_at = NOW()
       RETURNING *`,
      [emprendimientoId, tipo, JSON.stringify(contenido)]
    );

    res.json({ canvas: rows[0] });
  } catch (err) {
    console.error('[PUT /emprendimientos/:id/canvases/:tipo]', err.message);
    res.status(500).json({ error: 'No se pudo guardar el canvas' });
  }
});

// POST /emprendimientos/:id/tareas
router.post('/:id/tareas', async (req, res) => {
  const { id: emprendimientoId } = req.params;
  const { titulo, descripcion = '', eje = null, fecha_limite = null } = req.body;

  if (!titulo || !titulo.trim()) {
    return res.status(400).json({ error: 'El titulo es requerido' });
  }

  try {
    const empr = await pool.query('SELECT id FROM emprendimientos WHERE id = $1', [emprendimientoId]);
    if (empr.rows.length === 0) {
      return res.status(404).json({ error: 'Emprendimiento no encontrado' });
    }

    const { rows } = await pool.query(
      `INSERT INTO tareas (emprendimiento_id, titulo, descripcion, eje, fecha_limite, estado)
       VALUES ($1, $2, $3, $4, $5, 'pendiente')
       RETURNING *`,
      [emprendimientoId, titulo.trim(), descripcion, eje || null, fecha_limite || null]
    );

    res.status(201).json({ tarea: rows[0] });
  } catch (err) {
    console.error('[POST /emprendimientos/:id/tareas]', err.message);
    res.status(500).json({ error: 'No se pudo crear la tarea' });
  }
});

// PATCH /emprendimientos/tareas/:tareaId
router.patch('/tareas/:tareaId', async (req, res) => {
  const { tareaId } = req.params;
  const { estado } = req.body;

  const estadosValidos = ['pendiente', 'en_progreso', 'completada'];
  if (!estadosValidos.includes(estado)) {
    return res.status(400).json({ error: 'Estado de tarea invalido' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE tareas
       SET estado = $1,
           completada_at = CASE WHEN $1 = 'completada' THEN NOW() ELSE NULL END
       WHERE id = $2
       RETURNING *`,
      [estado, tareaId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Tarea no encontrada' });
    }

    res.json({ tarea: rows[0] });
  } catch (err) {
    console.error('[PATCH /emprendimientos/tareas/:tareaId]', err.message);
    res.status(500).json({ error: 'No se pudo actualizar la tarea' });
  }
});

export default router;
