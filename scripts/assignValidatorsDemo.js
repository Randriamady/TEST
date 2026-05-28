const pool = require('../db/pool');

async function assign() {
  const client = await pool.connect();
  try {
    // Map of title -> array of validator user ids
    const assignments = {
      'Facture TECNO #4521': [2],
      'Contrat AVENIR 2025': [2, 4],
      'Budget Q1 2025': [2],
      'Bon commande #BC-089': [4]
    };

    for (const [title, validators] of Object.entries(assignments)) {
      const res = await client.query('SELECT id, doc_metadata FROM documents WHERE title = $1', [title]);
      if (res.rows.length === 0) {
        console.log(`Document not found: ${title}`);
        continue;
      }
      const doc = res.rows[0];
      const metadata = doc.doc_metadata || {};
      metadata.validators = validators;
      await client.query('UPDATE documents SET doc_metadata = $1 WHERE id = $2', [metadata, doc.id]);
      console.log(`Assigned validators [${validators.join(',')}] to '${title}' (id=${doc.id})`);
    }

    console.log('Done assignments');
  } catch (err) {
    console.error('Error assigning validators:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

assign();
