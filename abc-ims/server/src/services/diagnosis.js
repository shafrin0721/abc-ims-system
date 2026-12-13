// Diagnosis service: draft, confirm and retrieve diagnostic reports.
// Confirm is a saga: (1) mark confirmed -> (2) post charge via Workflow/Billing
// -> (3) update patient's diagnosis. If a later step fails, earlier ones are compensated.
const express = require('express');
const store = require('../store');
const bus = require('../events');
const patients = require('./patients');
const imaging = require('./imaging');
const workflow = require('./workflow');
const { auth, allow } = require('../middleware/auth');

const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const getReport = (id) => store.get().reports.find(r => r.id === +id);
const audit = (req, action, r) => bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action, entity: 'report', entityId: r.id });

const router = express.Router();
router.use(auth);
router.get('/', (req, res) => {
  let rows = store.get().reports.slice();
  if (req.query.patientId) rows = rows.filter(r => r.patientId === +req.query.patientId);
  if (req.query.status) rows = rows.filter(r => r.status === req.query.status);
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(rows);
});
router.get('/:id', (req, res, next) => { const r = getReport(req.params.id); r ? res.json(r) : next(bad('Report not found', 404)); });

router.post('/', allow('admin', 'radiologist', 'doctor'), (req, res, next) => {
  try {
    const { patientId, imageId, findings, diagnosis } = req.body || {};
    if (!patients.getPatient(patientId)) throw bad('Patient not found', 404);
    let img = null;
    if (imageId) { img = imaging.getImage(imageId); if (!img || img.patientId !== +patientId) throw bad('Image not found for this patient', 404); }
    if (!String(findings || '').trim() || !String(diagnosis || '').trim()) throw bad('Findings and diagnosis are required');
    const r = {
      id: store.nextId('reports'), patientId: +patientId, imageId: img?.id ?? null, findings: findings.trim(), diagnosis: diagnosis.trim(),
      status: 'DRAFT', author: req.user.username, createdAt: new Date().toISOString(), confirmedAt: null, confirmedBy: null,
    };
    store.get().reports.push(r); store.save();
    workflow.recordTask({ type: 'REPORT_DRAFT', patientId: r.patientId, user: req.user, imageId: r.imageId, reportId: r.id });
    audit(req, 'CREATE', r);
    res.status(201).json(r);
  } catch (e) { next(e); }
});
router.put('/:id', allow('admin', 'radiologist', 'doctor'), (req, res, next) => {
  const r = getReport(req.params.id); if (!r) return next(bad('Report not found', 404));
  if (r.status === 'CONFIRMED') return next(bad('Confirmed reports are immutable', 409));
  const { findings, diagnosis } = req.body || {};
  if (findings !== undefined) r.findings = String(findings).trim();
  if (diagnosis !== undefined) r.diagnosis = String(diagnosis).trim();
  if (!r.findings || !r.diagnosis) return next(bad('Findings and diagnosis are required'));
  store.save(); audit(req, 'UPDATE', r); res.json(r);
});
router.post('/:id/confirm', allow('radiologist', 'doctor'), (req, res, next) => {
  const r = getReport(req.params.id); if (!r) return next(bad('Report not found', 404));
  if (r.status === 'CONFIRMED') return next(bad('Report already confirmed', 409));
  const before = { status: r.status, confirmedAt: r.confirmedAt, confirmedBy: r.confirmedBy };
  const patient = patients.getPatient(r.patientId); const prevDiagnosis = patient?.diagnosis;
  let done = null;
  try {
    r.status = 'CONFIRMED'; r.confirmedAt = new Date().toISOString(); r.confirmedBy = req.user.username;       // step 1
    done = workflow.recordTask({ type: 'REPORT_CONFIRM', patientId: r.patientId, user: req.user, imageId: r.imageId, reportId: r.id }); // step 2 (+charge)
    patients.setDiagnosis(r.patientId, r.diagnosis);                                                         // step 3
    store.save(); audit(req, 'CONFIRM', r);
    res.json(r);
  } catch (e) {                                                                                              // compensate
    Object.assign(r, before);
    if (done) workflow.undoTask(done.task, done.charge);
    if (patient) patients.setDiagnosis(r.patientId, prevDiagnosis);
    next(Object.assign(new Error('Confirmation failed and was rolled back: ' + e.message), { status: 500 }));
  }
});
router.delete('/:id', allow('admin', 'radiologist', 'doctor'), (req, res, next) => {
  const r = getReport(req.params.id); if (!r) return next(bad('Report not found', 404));
  if (r.status === 'CONFIRMED') return next(bad('Confirmed reports cannot be deleted', 409));
  store.get().reports = store.get().reports.filter(x => x.id !== r.id); store.save(); audit(req, 'DELETE', r);
  res.json({ deleted: r.id });
});

module.exports = { router, getReport };
