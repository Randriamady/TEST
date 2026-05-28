const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const createTables = async () => {
  const client = await pool.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(50) UNIQUE NOT NULL,
      email VARCHAR(100) UNIQUE NOT NULL,
      hashed_password VARCHAR,
      full_name VARCHAR(100),
      role VARCHAR(50),
      department VARCHAR(50),
      badge VARCHAR(10),
      avatar_color VARCHAR(10),
      is_active INTEGER DEFAULT 1,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      last_login TIMESTAMP WITH TIME ZONE
    );`);
    console.log("✅ Table 'users' créée/vérifiée");

    await client.query(`CREATE TABLE IF NOT EXISTS documents (
      id SERIAL PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      filename VARCHAR(255),
      file_size_kb INTEGER,
      file_type VARCHAR(20),
      category VARCHAR(50),
      department VARCHAR(50),
      supplier VARCHAR(100),
      project VARCHAR(100),
      amount NUMERIC(12,2),
      status VARCHAR(20) DEFAULT 'en_attente',
      uploaded_by INTEGER REFERENCES users(id),
      uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      validated_at TIMESTAMP WITH TIME ZONE,
      archived_at TIMESTAMP WITH TIME ZONE,
      doc_metadata JSONB
    );`);
    console.log("✅ Table 'documents' créée/vérifiée");

    await client.query(`CREATE TABLE IF NOT EXISTS workflows (
      id SERIAL PRIMARY KEY,
      doc_id INTEGER UNIQUE REFERENCES documents(id) ON DELETE CASCADE,
      current_step INTEGER DEFAULT 1,
      total_steps INTEGER DEFAULT 1,
      steps JSONB NOT NULL,
      status VARCHAR(20) DEFAULT 'en_cours',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );`);
    console.log("✅ Table 'workflows' créée/vérifiée");

    await client.query(`CREATE TABLE IF NOT EXISTS validations (
      id SERIAL PRIMARY KEY,
      doc_id INTEGER REFERENCES documents(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id),
      step INTEGER,
      action VARCHAR(10),
      comment TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );`);
    console.log("✅ Table 'validations' créée/vérifiée");

    await client.query(`CREATE TABLE IF NOT EXISTS fournisseurs (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) UNIQUE,
      secteur VARCHAR(50),
      total_documents INTEGER DEFAULT 0,
      avg_delay_days NUMERIC(5,2)
    );`);
    console.log("✅ Table 'fournisseurs' créée/vérifiée");

    await client.query(`CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      action VARCHAR(50),
      document_id INTEGER,
      old_status VARCHAR(20),
      new_status VARCHAR(20),
      ip_address VARCHAR(45),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );`);
    console.log("✅ Table 'audit_logs' créée/vérifiée");

    await client.query(`CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      document_id INTEGER REFERENCES documents(id),
      message TEXT,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );`);
    console.log("✅ Table 'notifications' créée/vérifiée");

    await client.query(`CREATE TABLE IF NOT EXISTS signatures (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      signature_data TEXT NOT NULL,
      name VARCHAR(100),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );`);
    console.log("✅ Table 'signatures' créée/vérifiée");

    await client.query(`CREATE TABLE IF NOT EXISTS document_signatures (
      id SERIAL PRIMARY KEY,
      doc_id INTEGER REFERENCES documents(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id),
      signature_id INTEGER REFERENCES signatures(id),
      page INTEGER,
      x INTEGER,
      y INTEGER,
      signed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );`);
    console.log("✅ Table 'document_signatures' créée/vérifiée");

    console.log("\n🎉 Toutes les tables ont été créées avec succès !");
  } catch (err) {
    console.error("❌ Erreur lors de la création :", err);
  } finally {
    client.release();
    await pool.end();
  }
};

createTables();