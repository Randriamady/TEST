const express = require('express');
const router = express.Router();
const pool = require('../db/pool');

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.*, COUNT(d.id) as doc_count
      FROM users u
      LEFT JOIN documents d ON u.id = d.uploaded_by
      GROUP BY u.id
      ORDER BY u.id
    `);
    const users = result.rows.map(u => ({
      id: u.id,
      username: u.username,
      email: u.email,
      full_name: u.full_name,
      role: u.role,
      department: u.department,
      badge: u.badge,
      avatar_color: u.avatar_color,
      is_active: u.is_active === 1,
      last_login: u.last_login,
      doc_count: parseInt(u.doc_count)
    }));
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/toggle-active', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await pool.query('SELECT is_active FROM users WHERE id = $1', [id]);
    if (user.rows.length === 0) return res.status(404).json({ error: 'Utilisateur non trouvé' });
    const newStatus = user.rows[0].is_active === 1 ? 0 : 1;
    await pool.query('UPDATE users SET is_active = $1 WHERE id = $2', [newStatus, id]);
    res.json({ status: 'ok', is_active: newStatus === 1 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// GET /api/users/:id - Récupérer un utilisateur par son ID
router.get('/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        const result = await pool.query(
            'SELECT id, username, full_name, email, role, department, badge, avatar_color FROM users WHERE id = $1',
            [userId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Utilisateur non trouvé' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});
module.exports = router;