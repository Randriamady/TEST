const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const insertData = async () => {
  const client = await pool.connect();
  try {
    // 1. Utilisateurs
    await client.query(`
      INSERT INTO users (username, email, full_name, role, department, badge, avatar_color, is_active)
      VALUES 
        ('Hervé', 'hrandry@sipromad.mg', 'R.R', 'admin', 'direction', 'direction', '#C9941A', 1),
        ('srazafy', 'sraz@sipromad.mg', 'Sonia', 'Finance', 'direction', '', '#3B82F6', 1),
        ('mtoto', 'mtoto@sipromad.mg', 'Mireille Toto', 'RH', 'DRH', 'DRH', '#7C3AED', 1),
        ('landria', 'landria@sipromad.mg', 'Luc Andria', 'Achat', 'Chef Achat', 'CA', '#059669', 1),
        ('jrakoto', 'jrakoto@sipromad.mg', 'Jean Rakoto', 'Contrôleur', 'Finance', 'CF', '#EF4444', 1),
        ('nrandria', 'nrandria@sipromad.mg', 'Nicolas Randria', 'Audit', 'Direction', 'AUD', '#0EA5E9', 1),
        ('kbot', 'kbot@sipromad.mg', 'Kevin Bot', 'Chef de projet', 'Projets', 'PM', '#10B981', 1)
      ON CONFLICT (username) DO NOTHING;
    `);
    console.log("✅ Utilisateurs ajoutés");

    const getUserId = async (username) => {
      const res = await client.query('SELECT id FROM users WHERE username = $1', [username]);
      return res.rows[0]?.id || 1;
    };
    const herveId = await getUserId('Hervé');

    // 3. Documents (10 documents)
    const docResult = await client.query(`
      INSERT INTO documents (title, filename, file_size_kb, file_type, category, department, supplier, project, amount, status, uploaded_by, uploaded_at)
      VALUES 
        ('Facture TECNO #4521', 'facture_4521.pdf', 2450, 'pdf', 'Facture', 'Finance', 'TECNO Madagascar', NULL, 2742000, 'en_attente', $1, NOW() - INTERVAL '2 days'),
        ('Contrat AVENIR 2025', 'contrat_avenir.docx', 856, 'docx', 'Contrat', 'Achat', 'AVENIR Constructions', NULL, NULL, 'en_validation', $1, NOW() - INTERVAL '3 days'),
        ('Budget Q1 2025', 'budget_q1.xlsx', 1100, 'xlsx', 'Budget', 'Finance', NULL, NULL, NULL, 'valide', $1, NOW() - INTERVAL '5 days'),
        ('Rapport Audit Interne', 'audit_jan.pdf', 4800, 'pdf', 'Rapport', 'Direction', NULL, NULL, NULL, 'archive', $1, NOW() - INTERVAL '10 days'),
        ('Bon commande #BC-089', 'bc089.pdf', 320, 'pdf', 'Bon de commande', 'Achat', 'AGRI Services', NULL, 1250000, 'valide', $1, NOW() - INTERVAL '7 days'),
        ('Photos chantier DIANA', 'chantier_diana.zip', 18300, 'zip', 'Photo', 'Projets', 'AVENIR Constructions', 'Projet DIANA', NULL, 'rejete', $1, NOW() - INTERVAL '8 days'),
        ('Demande d''achat Renault', 'demande_renault.pdf', 760, 'pdf', 'Demande', 'Achat', 'Renault Madagascar', 'Projet Renault', 850000, 'en_attente', $1, NOW() - INTERVAL '1 day'),
        ('Plan de paiement SOS', 'plan_paiement_sos.xlsx', 940, 'xlsx', 'Plan de paiement', 'Finance', 'SOS Madagascar', 'Projet SOS', 1245000, 'en_validation', $1, NOW() - INTERVAL '4 days'),
        ('Commande fournitures Informatique', 'commande_it.docx', 520, 'docx', 'Bon de commande', 'Achat', 'IT Supplies', NULL, 560000, 'en_attente', $1, NOW() - INTERVAL '6 days'),
        ('Rapport environnement BETA', 'rapport_beta.pdf', 2100, 'pdf', 'Rapport', 'Direction', 'BETA Industries', NULL, NULL, 'archive', $1, NOW() - INTERVAL '12 days')
      ON CONFLICT DO NOTHING
      RETURNING id, title;
    `, [herveId]);
    const docs = docResult.rows;
    console.log(`✅ ${docs.length} documents ajoutés`);

    // 3bis. Fournisseurs
    await client.query(`
      INSERT INTO fournisseurs (name, secteur, total_documents, avg_delay_days)
      VALUES
        ('TECNO Madagascar', 'Technologie', 12, 4.5),
        ('AVENIR Constructions', 'Construction', 9, 6.2),
        ('AGRI Services', 'Agriculture', 7, 3.8),
        ('Renault Madagascar', 'Automobile', 3, 5.1),
        ('SOS Madagascar', 'Services', 5, 4.0),
        ('IT Supplies', 'Informatique', 4, 2.7),
        ('BETA Industries', 'Industrie', 6, 5.8)
      ON CONFLICT (name) DO NOTHING;
    `);
    console.log("✅ Fournisseurs ajoutés");

    // 4. Workflows (pour chaque document)
    for (const doc of docs) {
      let steps, currentStep, status;
      if (doc.title === 'Facture TECNO #4521') {
        steps = [{ step: 1, role: "Achat", status: "done" }, { step: 2, role: "Finance", status: "pending" }, { step: 3, role: "DAF", status: "pending" }, { step: 4, role: "DG", status: "pending" }];
        currentStep = 2;
        status = 'en_cours';
      } else if (doc.title === 'Contrat AVENIR 2025') {
        steps = [{ step: 1, role: "Achat", status: "done" }, { step: 2, role: "Finance", status: "done" }, { step: 3, role: "DAF", status: "pending" }, { step: 4, role: "DG", status: "pending" }];
        currentStep = 3;
        status = 'en_cours';
      } else if (doc.title === 'Photos chantier DIANA') {
        steps = [{ step: 1, role: "Achat", status: "done" }, { step: 2, role: "Finance", status: "rejected" }, { step: 3, role: "DAF", status: "pending" }, { step: 4, role: "DG", status: "pending" }];
        currentStep = 2;
        status = 'rejete';
      } else if (doc.title === 'Plan de paiement SOS') {
        steps = [{ step: 1, role: "Finance", status: "done" }, { step: 2, role: "DAF", status: "pending" }, { step: 3, role: "DG", status: "pending" }];
        currentStep = 2;
        status = 'en_cours';
      } else if (doc.title === 'Demande d\'achat Renault') {
        steps = [{ step: 1, role: "Achat", status: "pending" }, { step: 2, role: "Finance", status: "pending" }];
        currentStep = 1;
        status = 'en_attente';
      } else {
        steps = [{ step: 1, role: "Achat", status: "done" }, { step: 2, role: "Finance", status: "pending" }, { step: 3, role: "DAF", status: "pending" }, { step: 4, role: "DG", status: "pending" }];
        currentStep = 2;
        status = 'en_cours';
      }
      await client.query(`
        INSERT INTO workflows (doc_id, current_step, total_steps, steps, status)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (doc_id) DO NOTHING;
      `, [doc.id, currentStep, steps.length, JSON.stringify(steps), status]);
    }
    console.log("✅ Workflows ajoutés");

    // 5. Validations
    const getDocId = async (title) => {
      const res = await client.query('SELECT id FROM documents WHERE title = $1', [title]);
      return res.rows[0]?.id;
    };
    const budgetId = await getDocId('Budget Q1 2025');
    if (budgetId) {
      await client.query(`
        INSERT INTO validations (doc_id, user_id, step, action, comment, created_at)
        VALUES 
          ($1, 1, 1, 'approuve', 'OK budget', NOW() - INTERVAL '4 days'),
          ($1, 1, 2, 'approuve', 'Validé', NOW() - INTERVAL '3 days')
        ON CONFLICT DO NOTHING;
      `, [budgetId]);
    }
    const bonId = await getDocId('Bon commande #BC-089');
    if (bonId) {
      await client.query(`
        INSERT INTO validations (doc_id, user_id, step, action, comment, created_at)
        VALUES 
          ($1, 1, 1, 'approuve', 'Conforme', NOW() - INTERVAL '6 days'),
          ($1, 1, 2, 'approuve', 'Bon de commande validé', NOW() - INTERVAL '5 days')
        ON CONFLICT DO NOTHING;
      `, [bonId]);
    }
    const planId = await getDocId('Plan de paiement SOS');
    if (planId) {
      await client.query(`
        INSERT INTO validations (doc_id, user_id, step, action, comment, created_at)
        VALUES 
          ($1, 1, 1, 'approuve', 'Plan reçu', NOW() - INTERVAL '3 days'),
          ($1, 1, 2, 'en_attente', 'En attente de signature DAF', NOW() - INTERVAL '2 days')
        ON CONFLICT DO NOTHING;
      `, [planId]);
    }
    const demandeRenaultId = await getDocId('Demande d\'achat Renault');
    if (demandeRenaultId) {
      await client.query(`
        INSERT INTO validations (doc_id, user_id, step, action, comment, created_at)
        VALUES 
          ($1, 4, 1, 'en_attente', 'Vérifier disponibilité budget', NOW() - INTERVAL '1 day')
        ON CONFLICT DO NOTHING;
      `, [demandeRenaultId]);
    }
    console.log("✅ Validations ajoutées");

    // 6. Notifications
    const factureId = await getDocId('Facture TECNO #4521');
    if (factureId) {
      await client.query(`
        INSERT INTO notifications (user_id, document_id, message, is_read, created_at)
        VALUES (1, $1, 'Nouvelle facture à valider', false, NOW() - INTERVAL '2 days'),
               (2, $1, 'Facture TECNO en attente de validation', false, NOW() - INTERVAL '1 day')
        ON CONFLICT DO NOTHING;
      `, [factureId]);
    }
    const sosId = await getDocId('Plan de paiement SOS');
    if (sosId) {
      await client.query(`
        INSERT INTO notifications (user_id, document_id, message, is_read, created_at)
        VALUES (2, $1, 'Plan de paiement SOS à valider', false, NOW() - INTERVAL '3 days')
        ON CONFLICT DO NOTHING;
      `, [sosId]);
    }
    const renaultId = await getDocId('Demande d\'achat Renault');
    if (renaultId) {
      await client.query(`
        INSERT INTO notifications (user_id, document_id, message, is_read, created_at)
        VALUES (4, $1, 'Demande d''achat Renault prête pour validation', false, NOW() - INTERVAL '1 day')
        ON CONFLICT DO NOTHING;
      `, [renaultId]);
    }
    console.log("✅ Notifications ajoutées");

    // 7. Signatures
    const signatureResult = await client.query(`
      INSERT INTO signatures (user_id, signature_data, name)
      VALUES 
        (1, 'signature-data-hs-1', 'Hervé Signature'),
        (3, 'signature-data-mtoto', 'Mireille Signature'),
        (4, 'signature-data-landria', 'Luc Signature')
      ON CONFLICT DO NOTHING
      RETURNING id, user_id;
    `);
    const savedSignatures = signatureResult.rows;
    if (savedSignatures.length) {
      const sigId = savedSignatures[0].id;
      const docSigId = await getDocId('Contrat AVENIR 2025');
      if (docSigId) {
        await client.query(`
          INSERT INTO document_signatures (doc_id, user_id, signature_id, page, x, y)
          VALUES ($1, $2, $3, 1, 100, 150)
          ON CONFLICT DO NOTHING;
        `, [docSigId, 1, sigId]);
      }
    }
    console.log("✅ Signatures ajoutées");

    // 8. Audit logs
    await client.query(`
      INSERT INTO audit_logs (user_id, action, document_id, old_status, new_status, ip_address, created_at)
      VALUES 
        (1, 'DÉPÔT', (SELECT id FROM documents WHERE title='Facture TECNO #4521' LIMIT 1), NULL, 'en_attente', '192.168.1.10', NOW() - INTERVAL '2 days'),
        (1, 'VALIDATION', (SELECT id FROM documents WHERE title='Budget Q1 2025' LIMIT 1), 'en_validation', 'valide', '192.168.1.10', NOW() - INTERVAL '3 days'),
        (2, 'REJET', (SELECT id FROM documents WHERE title='Photos chantier DIANA' LIMIT 1), 'en_validation', 'rejete', '192.168.1.20', NOW() - INTERVAL '1 day'),
        (4, 'SUIVI', (SELECT id FROM documents WHERE title='Demande d''achat Renault' LIMIT 1), NULL, 'en_attente', '192.168.1.30', NOW() - INTERVAL '1 day')
      ON CONFLICT DO NOTHING;
    `);
    console.log("✅ Audit logs ajoutés");

    console.log("\n🎉 Données de démonstration insérées avec succès !");
  } catch (err) {
    console.error("❌ Erreur lors de l'insertion :", err);
  } finally {
    client.release();
    await pool.end();
  }
};

insertData();