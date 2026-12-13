// Patient history (FR6): all records for a patient, ordered by date.
const express = require('express');
const store = require('../store');
const patients = require('./patients');
const billing = require('./billing');
const bus = require('../events');
const { auth } = require('../middleware/auth');

const router = express.Router();
router.use(auth);
router.get('/:patientId', (req, res) => {
  const p = patients.getPatient(req.params.patientId);
  if (!p) return res.status(404).json({ error: 'Patient not found' });
  const d = store.get();
  const events = [
    ...d.tasks.filter(t => t.patientId === p.id).map(t => ({ at: t.at, kind: 'task', ...t })),
    ...d.reports.filter(r => r.patientId === p.id).map(r => ({ at: r.createdAt, kind: 'report', ...r })),
  ].sort((a, b) => a.at.localeCompare(b.at));            // oldest -> newest
  const images = d.images.filter(i => i.patientId === p.id).map(({ storedName, ...i }) => i);
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'READ_HISTORY', entity: 'patient', entityId: p.id });
  res.json({ patient: { ...p, totalCost: billing.patientTotal(p.id) }, events, images, charges: billing.chargesFor(p.id), generatedAt: new Date().toISOString() });
});
module.exports = { router };
