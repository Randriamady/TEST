const express = require('express');
const router = express.Router();
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Données pour le graphique "Évolution des validations" (12 mois)
router.get('/validations-mensuelles', async (req, res) => {
  try {
    const months = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(d.toLocaleString('fr', { month: 'short', year: 'numeric' }));
    }

    const result = [];
    for (let i = 0; i < months.length; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
      const nextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1);

      const valides = await pool.query(
        `SELECT COUNT(*) FROM documents WHERE validated_at >= $1 AND validated_at < $2`,
        [date, nextMonth]
      );
      const enCours = await pool.query(
        `SELECT COUNT(*) FROM documents WHERE status = 'en_attente' AND uploaded_at >= $1 AND uploaded_at < $2`,
        [date, nextMonth]
      );
      const rejetes = await pool.query(
        `SELECT COUNT(*) FROM documents WHERE status = 'rejete' AND uploaded_at >= $1 AND uploaded_at < $2`,
        [date, nextMonth]
      );
      result.push({
        mois: months[i],
        valides: parseInt(valides.rows[0].count),
        en_cours: parseInt(enCours.rows[0].count),
        rejetes: parseInt(rejetes.rows[0].count)
      });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Données pour le graphique "Par département"
router.get('/documents-par-departement', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT department, COUNT(*) as count
      FROM documents
      GROUP BY department
      ORDER BY count DESC
    `);
    res.json(result.rows.map(r => ({ department: r.department || 'Non spécifié', count: parseInt(r.count) })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;