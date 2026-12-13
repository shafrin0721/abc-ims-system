// Workflow service: orchestrates tasks and owns the time-stamped task log.
// Every step (upload, classify, draft, confirm) is a Task linked to patient, staff, cost.
const express = require('express');
const store = require('../store');
const bus = require('../events');
const billing = require('./billing');
const staffSvc = require('./staff');
const { auth } = require('../middleware/auth');

// Records a task and posts its charge. Returns { task, charge }.
function recordTask({ type, patientId, user, imageId = null, reportId = null, modality = null, note = '' }) {
  const d = store.get();
  const staff = user.staffId ? staffSvc.getStaff(user.staffId) : null;
  const amount = billing.priceFor(type, modality);
  const task = {
    id: store.nextId('tasks'), type, patientId, imageId, reportId,
    staffId: staff?.id ?? null, staffName: staff?.name ?? user.username, // snapshot survives staff deletion
    cost: amount, note, at: new Date().toISOString(),
  };
  d.tasks.push(task);
  const charge = amount > 0
    ? billing.postCharge({ patientId, taskId: task.id, taskType: type, amount, description: `${type}${modality ? ' (' + modality + ')' : ''}` })
    : null;
  store.save();
  bus.emit('audit', { actor: user.username, actorRole: user.role, action: `TASK_${type}`, entity: 'task', entityId: task.id, detail: `patient ${patientId}` });
  return { task, charge };
}
function undoTask(task, charge) {   // compensating action
  const d = store.get();
  d.tasks = d.tasks.filter(t => t.id !== task.id);
  if (charge) billing.voidCharge(charge.id);
  store.save();
}

const router = express.Router();
router.use(auth);
router.get('/tasks', (req, res) => {
  let rows = store.get().tasks.slice();
  if (req.query.patientId) rows = rows.filter(t => t.patientId === +req.query.patientId);
  rows.sort((a, b) => b.at.localeCompare(a.at));          // newest first
  res.json(rows.slice(0, +req.query.limit || 500));
});

module.exports = { router, recordTask, undoTask };
