const pool = require('./db/pool');

async function testConnection() {
  try {
    const result = await pool.query('SELECT NOW() as time, version() as pg_version');
    console.log('✅ Connexion Supabase réussie !');
    console.log('Heure:', result.rows[0].time);
    console.log('Version:', result.rows[0].pg_version);
  } catch (err) {
    console.error('❌ Erreur:', err.message);
  } finally {
    await pool.end();
  }
}

testConnection();