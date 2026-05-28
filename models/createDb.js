const { Pool } = require('pg');
require('dotenv').config();

// When creating the database, connect to an existing maintenance DB
// (default: 'postgres') instead of the target DB which doesn't exist yet.
const initialDatabase = process.env.DB_INITIAL_DATABASE || 'postgres';

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: initialDatabase,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

pool.connect()
  .then(() => pool.query('CREATE DATABASE ' + process.env.DB_NAME))
  .then(() => { console.log('✅ Base ' + process.env.DB_NAME + ' créée'); pool.end(); })
  .catch(err => {
    if (err.code === '42P04') console.log('ℹ️ La base existe déjà');
    else console.error('Erreur:', err.message);
    pool.end();
  });