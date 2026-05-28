const express = require('express');
const { Pool } = require('pg');
require('dotenv').config();

const router = express.Router();

const sagePool = new Pool({
  host: process.env.SAGE_DB_HOST,
  port: process.env.SAGE_DB_PORT,
  database: process.env.SAGE_DB_NAME,
  user: process.env.SAGE_DB_USER,
  password: process.env.SAGE_DB_PASSWORD,
  ssl: process.env.SAGE_DB_SSL === 'true'
});

const getQuery = (envName, defaultQuery) => process.env[envName] || defaultQuery;

async function getCount(query) {
  const result = await sagePool.query(query);
  return result.rows[0]?.count || 0;
}

async function queryRows(query) {
  const result = await sagePool.query(query);
  return result.rows || [];
}

router.get('/stats', async (req, res) => {
  try {
    const clients = await getCount(getQuery('SAGE_CLIENTS_COUNT_QUERY', 'SELECT COUNT(*)::int AS count FROM clients'));
    const factures = await getCount(getQuery('SAGE_INVOICES_COUNT_QUERY', 'SELECT COUNT(*)::int AS count FROM invoices'));
    const stocks = await getCount(getQuery('SAGE_STOCKS_COUNT_QUERY', 'SELECT COUNT(*)::int AS count FROM stocks'));
    const commandes = await getCount(getQuery('SAGE_ORDERS_COUNT_QUERY', 'SELECT COUNT(*)::int AS count FROM orders'));

    res.json({ clients, factures, stocks, commandes, lastSync: new Date().toISOString() });
  } catch (err) {
    console.error('Erreur Sage stats:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/sync', async (req, res) => {
  try {
    const clients = await queryRows(getQuery('SAGE_CLIENTS_LIST_QUERY', 'SELECT id, name FROM clients ORDER BY name LIMIT 200'));
    const factures = await queryRows(getQuery('SAGE_INVOICES_LIST_QUERY', 'SELECT id, reference, total_amount FROM invoices ORDER BY created_at DESC LIMIT 200'));
    const stocks = await queryRows(getQuery('SAGE_STOCKS_LIST_QUERY', 'SELECT id, reference, quantity FROM stocks ORDER BY id LIMIT 200'));
    const commandes = await queryRows(getQuery('SAGE_ORDERS_LIST_QUERY', 'SELECT id, reference, status FROM orders ORDER BY created_at DESC LIMIT 200'));

    res.json({
      message: 'Synchronisation Sage réussie',
      synced_at: new Date().toISOString(),
      data: { clients, factures, stocks, commandes }
    });
  } catch (err) {
    console.error('Erreur Sage sync:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
