import { Router } from 'express';
import pool from '../db.js';
import { generarResumen } from '../services/claude.js';
import { enviarCorreo } from '../services/mail.js';

const router = Router();

// POST /resumen
// Body: { emprendimiento_id: uuid, enviar_correo?: boolean }
router.post('/', async (req, res) => {
  const { emprendimiento_id, enviar_correo = false } = req.body;

  if (!emprendimiento_id) {
    return res.status(400).json({ error: 'emprendimiento_id es requerido' });
  }

  try {
    const [empResult, ejesResult, tareasResult, sesionesResult] = await Promise.all([
      pool.query('SELECT * FROM emprendimientos WHERE id = $1', [emprendimiento_id]),
      pool.query('SELECT * FROM avance_ejes WHERE emprendimiento_id = $1 ORDER BY eje', [emprendimiento_id]),
      pool.query('SELECT * FROM tareas WHERE emprendimiento_id = $1 ORDER BY fecha_limite ASC', [emprendimiento_id]),
      pool.query('SELECT * FROM sesiones WHERE emprendimiento_id = $1 ORDER BY fecha DESC LIMIT 5', [emprendimiento_id]),
    ]);

    if (empResult.rows.length === 0) {
      return res.status(404).json({ error: 'Emprendimiento no encontrado' });
    }

    const emprendimiento = empResult.rows[0];
    const datos = {
      emprendimiento,
      ejes: ejesResult.rows,
      tareas: tareasResult.rows,
      sesiones: sesionesResult.rows,
    };

    const { contenido, modelo } = await generarResumen(datos);

    const { rows: [resumen] } = await pool.query(
      `INSERT INTO resumenes (emprendimiento_id, contenido, modelo)
       VALUES ($1, $2, $3) RETURNING *`,
      [emprendimiento_id, contenido, modelo]
    );

    if (enviar_correo && emprendimiento.contacto_email) {
      const asunto = `Resumen de avance — ${emprendimiento.nombre}`;
      const estado = await enviarCorreo({ destinatario: emprendimiento.contacto_email, asunto, contenido });
      await pool.query(
        `INSERT INTO correos (emprendimiento_id, resumen_id, destinatario, asunto, estado, enviado_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [emprendimiento_id, resumen.id, emprendimiento.contacto_email, asunto, estado]
      );
    }

    res.json({ resumen });
  } catch (err) {
    console.error('[POST /resumen]', err.message);
    res.status(500).json({ error: err.message });
  }
});

export default router;
