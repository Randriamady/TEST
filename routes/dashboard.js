const express = require('express');
const router = express.Router();
const pool = require('../db/pool');

const validatorRoles = ['finance', 'daf', 'dg', 'audit', 'validateur', 'validation'];
const isDirectionUser = (user) => {
  const role = (user.role || '').toLowerCase();
  const department = (user.department || '').toLowerCase();
  return role.includes('direction') || department.includes('direction');
};
const isValidatorUser = (user) => {
  const role = (user.role || '').toLowerCase();
  const department = (user.department || '').toLowerCase();
  return isDirectionUser(user) || validatorRoles.includes(role) || department.includes('direction');
};
const canViewAllDashboardStats = (user) => isValidatorUser(user);

router.get('/stats', async (req, res) => {
  try {
    const byDepartment = !canViewAllDashboardStats(req.user);
    const departmentFilter = byDepartment ? 'WHERE department = $1' : '';
    const params = byDepartment ? [req.user.department] : [];

    const total = await pool.query(`SELECT COUNT(*) FROM documents ${departmentFilter}`, params);
    const en_attente = await pool.query(
      `SELECT COUNT(*) FROM documents ${departmentFilter} ${departmentFilter ? 'AND' : 'WHERE'} status = 'en_attente'`,
      params
    );
    const valides = await pool.query(
      `SELECT COUNT(*) FROM documents ${departmentFilter} ${departmentFilter ? 'AND' : 'WHERE'} status = 'valide'`,
      params
    );
    const en_retard = await pool.query(
      `SELECT COUNT(*) FROM documents ${departmentFilter} ${departmentFilter ? 'AND' : 'WHERE'} status = 'en_attente' AND EXTRACT(DAY FROM NOW() - uploaded_at) > 7`,
      params
    );
    const avg_delay = await pool.query(
      `SELECT AVG(EXTRACT(EPOCH FROM (validated_at - uploaded_at))/86400) AS delai FROM documents ${departmentFilter} ${departmentFilter ? 'AND' : 'WHERE'} validated_at IS NOT NULL`,
      params
    );
    res.json({
      total_documents: parseInt(total.rows[0].count),
      en_attente: parseInt(en_attente.rows[0].count),
      valides: parseInt(valides.rows[0].count),
      en_retard: parseInt(en_retard.rows[0].count),
      delai_moyen: (avg_delay.rows[0].delai ? parseFloat(avg_delay.rows[0].delai).toFixed(1) : '0')
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;