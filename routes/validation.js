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

// Vérifie si l'utilisateur fait partie des validateurs sélectionnés pour le document
const isSelectedValidator = (user, document) => {
  const validators = Array.isArray(document?.doc_metadata?.validators)
    ? document.doc_metadata.validators.map(String)
    : [];
  return validators.includes(String(user.id));
};

// GET /pending – Documents en attente de signature pour l'utilisateur connecté
router.get('/pending', async (req, res) => {
  try {
    const userId = String(req.user.id);
    const result = await pool.query(
      `SELECT d.* 
       FROM documents d
       WHERE d.status IN ('en_attente', 'en_validation')
         AND (d.doc_metadata->'validators')::jsonb @> $1::jsonb
         AND NOT EXISTS (
           SELECT 1 FROM document_signatures ds
           WHERE ds.doc_id = d.id AND ds.user_id = $2
         )
       ORDER BY d.uploaded_at DESC`,
      [JSON.stringify([userId]), req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST /signatures/save – Sauvegarder une signature dessinée
router.post('/signatures/save', async (req, res) => {
  const userId = req.user.id;
  const { image_data, name } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO signatures (user_id, signature_data, name) VALUES ($1, $2, $3) RETURNING id',
      [userId, image_data, name || 'Signature']
    );
    res.json({ id: result.rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /signatures/user – Récupérer la signature la plus récente de l'utilisateur
router.get('/signatures/user', async (req, res) => {
  const userId = req.user.id;
  try {
    const result = await pool.query(
      'SELECT id, name, signature_data FROM signatures WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    res.json(result.rows[0] || null);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST /:doc_id/sign – Appliquer une signature sur un document
router.post('/:doc_id/sign', async (req, res) => {
  const userId = req.user.id;
  const { doc_id } = req.params;
  const { signature_id, page, x, y } = req.body;

  try {
    // 1. Vérifier l'existence du document
    const docResult = await pool.query('SELECT * FROM documents WHERE id = $1', [doc_id]);
    if (docResult.rows.length === 0) {
      return res.status(404).json({ error: 'Document non trouvé' });
    }
    const document = docResult.rows[0];

    // 2. Vérifier que l'utilisateur est dans la liste des validateurs
    if (!isSelectedValidator(req.user, document)) {
      return res.status(403).json({ error: 'Vous n\'êtes pas autorisé à signer ce document' });
    }

    // 3. Vérifier qu'il n'a pas déjà signé
    const existing = await pool.query(
      'SELECT id FROM document_signatures WHERE doc_id = $1 AND user_id = $2',
      [doc_id, userId]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Vous avez déjà signé ce document' });
    }

    // 4. Insérer la signature
    await pool.query(
      `INSERT INTO document_signatures (doc_id, user_id, signature_id, page, x, y, signed_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [doc_id, userId, signature_id, page, x, y]
    );

    // 5. Mettre à jour le statut selon le nombre de signatures
    const validators = document.doc_metadata?.validators || [];
    const signedCount = await pool.query(
      'SELECT COUNT(DISTINCT user_id) FROM document_signatures WHERE doc_id = $1',
      [doc_id]
    );
    if (signedCount.rows[0].count >= validators.length) {
      await pool.query('UPDATE documents SET status = $1 WHERE id = $2', ['signe', doc_id]);
    } else if (document.status === 'en_attente') {
      await pool.query('UPDATE documents SET status = $1 WHERE id = $2', ['en_validation', doc_id]);
    }

    res.json({ message: 'Signature enregistrée avec succès' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;