const express = require('express');
const router = express.Router();
const pool = require('../db/pool');

router.get('/logs', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const result = await pool.query(`
      SELECT l.*, u.full_name as user_name, u.username, u.avatar_color
      FROM audit_logs l
      LEFT JOIN users u ON l.user_id = u.id
      ORDER BY l.created_at DESC
      LIMIT $1
    `, [limit]);
    const logs = result.rows.map(log => ({
      id: log.id,
      created_at: log.created_at,
      user_name: log.user_name || 'Inconnu',
      user_initials: (log.username || '??').substring(0,2).toUpperCase(),
      user_avatar: log.avatar_color || '#ccc',
      action: log.action,
      document_title: null,
      old_status: log.old_status,
      new_status: log.new_status,
      ip_address: log.ip_address
    }));
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const total_actions = await pool.query('SELECT COUNT(*) FROM audit_logs');
    const total_users = await pool.query('SELECT COUNT(*) FROM users');
    const incidents = await pool.query("SELECT COUNT(*) FROM audit_logs WHERE action = 'REJET'");
    res.json({
      total_actions: parseInt(total_actions.rows[0].count),
      total_users: parseInt(total_users.rows[0].count),
      incidents: parseInt(incidents.rows[0].count),
      audits_planifies: 12
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;