// updatePasswords.js
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');

const updatePasswords = async () => {
  const hashed = bcrypt.hashSync('password123', 10);
  await pool.query('UPDATE users SET hashed_password = $1 WHERE hashed_password IS NULL OR hashed_password = \'\'', [hashed]);
  console.log('Mots de passe mis à jour');
  process.exit();
};
updatePasswords();