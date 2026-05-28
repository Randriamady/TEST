const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { PDFDocument } = require('pdf-lib');
const pool = require('../db/pool');

const router = express.Router();

// Configuration multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 } // 20 Mo
});

// Helper : accès total pour la direction
const canViewAllDocuments = (user) => {
  const role = (user.role || '').toLowerCase();
  const department = (user.department || '').toLowerCase();
  return role.includes('direction') || department.includes('direction');
};

// Helper : vérifier si l'utilisateur est dans la liste des validateurs
const isSelectedValidator = (user, document) => {
  const validators = Array.isArray(document?.doc_metadata?.validators)
    ? document.doc_metadata.validators.map(String)
    : [];
  return validators.includes(String(user.id));
};

// GET / – Liste des documents (avec filtres)
router.get('/', async (req, res) => {
  try {
    const { category, status, limit = 100, skip = 0 } = req.query;
    let query = 'SELECT * FROM documents WHERE 1=1';
    const params = [];
    if (category) {
      query += ' AND category = $' + (params.length + 1);
      params.push(category);
    }
    if (status) {
      query += ' AND status = $' + (params.length + 1);
      params.push(status);
    }
    if (!canViewAllDocuments(req.user)) {
      query += ' AND department = $' + (params.length + 1);
      params.push(req.user.department);
    }
    query += ` ORDER BY uploaded_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, skip);
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /search – Recherche par titre
router.get('/search', async (req, res) => {
  try {
    const { q, status } = req.query;
    if (!q) return res.json([]);
    let query = 'SELECT * FROM documents WHERE title ILIKE $1';
    const params = [`%${q}%`];
    if (status) {
      query += ' AND status = $' + (params.length + 1);
      params.push(status);
    }
    if (!canViewAllDocuments(req.user)) {
      query += ' AND department = $' + (params.length + 1);
      params.push(req.user.department);
    }
    query += ' ORDER BY uploaded_at DESC LIMIT 50';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /:id/file – Télécharger le fichier original
router.get('/:id/file', async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await pool.query('SELECT * FROM documents WHERE id = $1', [id]);
    if (doc.rows.length === 0) return res.status(404).json({ error: 'Document non trouvé' });
    const document = doc.rows[0];
    if (!canViewAllDocuments(req.user) && document.department !== req.user.department) {
      return res.status(403).json({ error: 'Accès refusé' });
    }
    if (!document.filename) return res.status(404).json({ error: 'Pas de fichier associé' });
    const filePath = path.join(__dirname, '../uploads', document.filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Fichier manquant' });
    res.sendFile(filePath);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /:id/signed – Générer le PDF avec toutes les signatures
// GET /:id/signed – Générer le PDF avec toutes les signatures
router.get('/:id/signed', async (req, res) => {
    try {
        const { id } = req.params;
        const doc = await pool.query('SELECT * FROM documents WHERE id = $1', [id]);
        if (doc.rows.length === 0) return res.status(404).json({ error: 'Document non trouvé' });
        const document = doc.rows[0];

        // ✅ CORRECTION: Élargir les droits d'accès
        // Un utilisateur peut voir le document signé s'il est:
        // 1. Le déposant du document
        // 2. Un validateur désigné (même s'il n'a pas encore signé)
        // 3. Un administrateur / direction
        
        const isUploader = req.user.id === document.uploaded_by;
        
        // Vérifier si l'utilisateur est dans la liste des validateurs
        const validators = Array.isArray(document?.doc_metadata?.validators)
            ? document.doc_metadata.validators.map(String)
            : [];
        const isValidator = validators.includes(String(req.user.id));
        
        // Vérifier si l'utilisateur est admin/direction
        const isAdmin = (req.user.role || '').toLowerCase().includes('direction') || 
                        (req.user.department || '').toLowerCase().includes('direction');
        
        if (!isUploader && !isValidator && !isAdmin) {
            return res.status(403).json({ error: 'Accès refusé - Vous n\'êtes pas autorisé à voir ce document' });
        }

        const filePath = path.join(__dirname, '../uploads', document.filename);
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Fichier manquant' });

        // Récupérer toutes les signatures du document
        const signatures = await pool.query(
            `SELECT ds.*, s.signature_data
             FROM document_signatures ds
             JOIN signatures s ON ds.signature_id = s.id
             WHERE ds.doc_id = $1
             ORDER BY ds.signed_at ASC`,
            [id]
        );

        if (signatures.rows.length === 0) {
            // Pas de signatures, envoyer le fichier original
            return res.sendFile(filePath);
        }

        const pdfBytes = fs.readFileSync(filePath);
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const pages = pdfDoc.getPages();

        for (const sig of signatures.rows) {
            const pageIndex = sig.page - 1;
            if (pageIndex < 0 || pageIndex >= pages.length) continue;
            const page = pages[pageIndex];
            const { width, height } = page.getSize();
            const base64Data = sig.signature_data.split(',')[1];
            const imageBytes = Buffer.from(base64Data, 'base64');
            const signatureImage = await pdfDoc.embedPng(imageBytes);
            const desiredWidth = 120;
            const scale = desiredWidth / signatureImage.width;
            const imgDims = signatureImage.scale(scale);
            const x = Math.max(0, Math.min(width - imgDims.width, sig.x - imgDims.width / 2));
            const y = Math.max(0, Math.min(height - imgDims.height, sig.y - imgDims.height / 2));
            page.drawImage(signatureImage, { x, y, width: imgDims.width, height: imgDims.height });
        }

        const signedPdfBytes = await pdfDoc.save();
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=signed_${document.filename}`);
        res.send(Buffer.from(signedPdfBytes));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});
// GET /:id – Détails d'un document
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM documents WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Document non trouvé' });
    const doc = result.rows[0];
    if (!canViewAllDocuments(req.user) && doc.department !== req.user.department) {
      return res.status(403).json({ error: 'Accès refusé' });
    }
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /:id/signatures – Liste des signatures d'un document
router.get('/:id/signatures', async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await pool.query('SELECT * FROM documents WHERE id = $1', [id]);
    if (doc.rows.length === 0) return res.status(404).json({ error: 'Document non trouvé' });
    const document = doc.rows[0];
    if (!canViewAllDocuments(req.user) && document.department !== req.user.department && !isSelectedValidator(req.user, document)) {
      return res.status(403).json({ error: 'Accès refusé' });
    }
    const result = await pool.query(
      `SELECT ds.id as ds_id, ds.user_id, ds.signature_id, ds.page, ds.x, ds.y, ds.signed_at,
              s.signature_data, u.full_name
       FROM document_signatures ds
       LEFT JOIN signatures s ON ds.signature_id = s.id
       LEFT JOIN users u ON ds.user_id = u.id
       WHERE ds.doc_id = $1
       ORDER BY ds.signed_at ASC`,
      [id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST / – Importer un document et sélectionner les validateurs
router.post('/', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(500).json({ error: err.message });
    }
    next();
  });
}, async (req, res) => {
  try {
    const { title, description, validators } = req.body;
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'Fichier requis' });
    if (!title || !validators) return res.status(400).json({ error: 'Le titre et les validateurs sont requis' });

    let selectedValidators = validators;
    if (typeof validators === 'string') {
      try {
        selectedValidators = JSON.parse(validators);
      } catch {
        selectedValidators = [validators];
      }
    }
    if (!Array.isArray(selectedValidators)) {
      selectedValidators = [selectedValidators].filter(Boolean);
    }

    const fileSizeKb = Math.round(file.size / 1024);
    const fileType = path.extname(file.originalname).substring(1);
    const docMetadata = {
      description: description || '',
      validators: selectedValidators
    };

    const result = await pool.query(
      `INSERT INTO documents 
       (title, filename, file_size_kb, file_type, category, department, status, uploaded_by, doc_metadata)
       VALUES ($1, $2, $3, $4, $5, $6, 'en_attente', $7, $8) RETURNING *`,
      [title, file.filename, fileSizeKb, fileType, 'Document', req.user.department, req.user.id, docMetadata]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;