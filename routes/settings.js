const express = require('express');
const router = express.Router();

let settings = {
  org_name: 'SIPROMAD',
  system_email: 'ged@sipromad.mg',
  retention_years: 7,
  validation_deadline: 5
};

router.get('/', (req, res) => {
  res.json(settings);
});

router.put('/', (req, res) => {
  const { org_name, system_email, retention_years, validation_deadline } = req.body;
  if (org_name) settings.org_name = org_name;
  if (system_email) settings.system_email = system_email;
  if (retention_years) settings.retention_years = retention_years;
  if (validation_deadline) settings.validation_deadline = validation_deadline;
  res.json({ message: 'Paramètres sauvegardés' });
});

module.exports = router;