const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
require('dotenv').config();

// Import des routeurs

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const documentsRoutes = require('./routes/documents');
//const workflowsRoutes = require('./routes/workflows');
const auditRoutes = require('./routes/audit');
const usersRoutes = require('./routes/users');
const settingsRoutes = require('./routes/settings');
const notificationsRoutes = require('./routes/notifications');
const validationRoutes = require('./routes/validation');
const chartsRoutes = require('./routes/charts');
const sageRoutes = require('./routes/sage');

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware
app.use(cors({ origin: 'http://127.0.0.1:5500' }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// Dossier uploads
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// ======================= ROUTES PUBLIQUES =======================
app.use('/api/auth', authRoutes);   // Authentification

// ======================= MIDDLEWARE D'AUTHENTIFICATION =======================
const authenticate = (req, res, next) => {
  // Exempter la route d'authentification
  if (req.path.startsWith('/api/auth')) return next();

  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Non authentifié' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token invalide' });
  }
};

// Appliquer la protection à toutes les routes /api (sauf /api/auth)
app.use('/api', authenticate);

// ======================= ROUTES PROTÉGÉES =======================
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/documents', documentsRoutes);
//app.use('/api/workflows', workflowsRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/validation', validationRoutes);
app.use('/api/charts', chartsRoutes);
app.use('/api/sage', sageRoutes);

// Route de test
app.get('/', (req, res) => {
  res.json({ message: 'API SIPROMAD GED (Node.js)' });
});

// Middleware d'erreur global
app.use((err, req, res, next) => {
  console.error('Erreur serveur:', err);
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: err.message || 'Erreur serveur interne' });
});

// Démarrage du serveur
app.listen(PORT, () => {
  console.log(`Serveur démarré sur http://127.0.0.1:${PORT}`);
});