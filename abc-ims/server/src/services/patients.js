// Patient service: owns patient accounts.
const express = require('express');
const store = require('../store');
const bus = require('../events');
const billing = require('./billing');
const { auth, allow } = require('../middleware/auth');

const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const clean = (b) => ({
  name: String(b.name || '').trim(),
  address: String(b.address || '').trim(),
  conditions: Array.isArray(b.conditions) ? b.conditions.map(String).map(s => s.trim()).filter(Boolean)
    : String(b.conditions || '').split(',').map(s => s.trim()).filter(Boolean),
  diagnosis: String(b.diagnosis || '').trim(),
});
const view = (p) => ({ ...p, totalCost: billing.patientTotal(p.id) }); // cost is derived, never stored

const getPatient = (id) => store.get().patients.find(p => p.id === +id);
const countPatients = () => store.get().patients.length;
function setDiagnosis(id, text) { const p = getPatient(id); if (p) { p.diagnosis = text; p.updatedAt = new Date().toISOString(); store.save(); } }

const router = express.Router();
router.use(auth);

router.get('/', (req, res) => {
  const q = String(req.query.q || '').toLowerCase();
  let rows = store.get().patients;
  if (q) rows = rows.filter(p => String(p.id).includes(q) || p.name.toLowerCase().includes(q) || p.conditions.join(' ').toLowerCase().includes(q));
  res.json({ count: countPatients(), patients: rows.map(view) });
});
router.get('/count', (req, res) => res.json({ count: countPatients() }));
router.get('/:id', (req, res, next) => {
  const p = getPatient(req.params.id); if (!p) return next(bad('Patient not found', 404));
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'READ', entity: 'patient', entityId: p.id });
  res.json(view(p));
});
router.post('/', allow('admin', 'doctor'), (req, res, next) => {
  const f = clean(req.body); if (!f.name) return next(bad('Name is required'));
  if (!f.address) return next(bad('Address is required'));
  const p = { id: store.nextId('patients'), ...f, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  store.get().patients.push(p); store.save();
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'CREATE', entity: 'patient', entityId: p.id });
  res.status(201).json(view(p));
});
router.put('/:id', allow('admin', 'doctor'), (req, res, next) => {
  const p = getPatient(req.params.id); if (!p) return next(bad('Patient not found', 404));
  const f = clean({ ...p, ...req.body }); if (!f.name) return next(bad('Name is required'));
  Object.assign(p, f, { updatedAt: new Date().toISOString() }); store.save();
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'UPDATE', entity: 'patient', entityId: p.id });
  res.json(view(p));
});
router.delete('/:id', allow('admin'), (req, res, next) => {
  const d = store.get(); const p = getPatient(req.params.id); if (!p) return next(bad('Patient not found', 404));
  // Clinical records are subject to statutory retention (report s5.1): block erasure once confirmed.
  if (d.reports.some(r => r.patientId === p.id && r.status === 'CONFIRMED') || billing.chargesFor(p.id).length)
    return next(bad('Patient has confirmed reports or charges; clinical/financial records must be retained', 409));
  d.patients = d.patients.filter(x => x.id !== p.id);
  d.images = d.images.filter(i => i.patientId !== p.id); d.tasks = d.tasks.filter(t => t.patientId !== p.id); d.reports = d.reports.filter(r => r.patientId !== p.id);
  store.save();
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'DELETE', entity: 'patient', entityId: p.id });
  res.json({ deleted: p.id });
});

module.exports = { router, getPatient, countPatients, setDiagnosis };
