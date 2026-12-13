// Billing service: owns charges. Per-task costs, patient totals, group total.
const express = require('express');
const store = require('../store');
const bus = require('../events');
const { auth, allow } = require('../middleware/auth');

// Price list (currency-neutral units; configurable in a real deployment).
const PRICES = {
  UPLOAD: { MRI: 300, CT: 250, 'X-ray': 80 },
  CLASSIFY: 20,
  REPORT_DRAFT: 60,
  REPORT_CONFIRM: 120,
  CONSULTATION: 100,
};
const priceFor = (type, modality) => {
  const p = PRICES[type];
  return typeof p === 'object' ? (p[modality] ?? 0) : (p ?? 0);
};

function postCharge({ patientId, taskId, taskType, amount, description }) {
  const d = store.get();
  const c = { id: store.nextId('charges'), patientId, taskId, taskType, amount, description, at: new Date().toISOString(), voided: false };
  d.charges.push(c);
  store.save();
  return c;
}
function voidCharge(id) {           // compensating action for the saga
  const c = store.get().charges.find(x => x.id === id);
  if (c) { c.voided = true; store.save(); }
}
const live = () => store.get().charges.filter(c => !c.voided);
const patientTotal = (pid) => live().filter(c => c.patientId === pid).reduce((s, c) => s + c.amount, 0);
const groupTotal = () => live().reduce((s, c) => s + c.amount, 0);
const chargesFor = (pid) => live().filter(c => c.patientId === pid);

const router = express.Router();
router.use(auth);
router.get('/prices', (req, res) => res.json(PRICES));
router.get('/summary', allow('admin', 'finance', 'doctor'), (req, res) => {
  const d = store.get();
  const byPatient = d.patients.map(p => ({ patientId: p.id, name: p.name, total: patientTotal(p.id) }));
  res.json({ groupTotal: groupTotal(), patientCount: d.patients.length, byPatient });
});
router.get('/patients/:id', allow('admin', 'finance', 'doctor', 'radiologist'), (req, res) => {
  const id = +req.params.id;
  res.json({ patientId: id, total: patientTotal(id), charges: chargesFor(id) });
});

module.exports = { router, PRICES, priceFor, postCharge, voidCharge, patientTotal, groupTotal, chargesFor };
