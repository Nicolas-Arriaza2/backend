import { Router } from 'express';
import pool from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  const { tipo } = req.query;

  try {
    const values = [];
    let where = 'WHERE publicado = true';

    if (tipo) {
      values.push(tipo);
      where += ` AND tipo = $${values.length}`;
    }

    const { rows } = await pool.query(
      `SELECT id, categoria, tipo, nombre, descripcion, caracteristicas, precio, publicado
       FROM proveedores
       ${where}
       ORDER BY nombre ASC`,
      values
    );

    res.json({ proveedores: rows });
  } catch (err) {
    console.error('[GET /proveedores]', err.message);
    res.status(500).json({ error: 'No se pudieron cargar los proveedores' });
  }
});

export default router;
