// Audit / Notification service: immutable, append-only event log.
const express = require('express');
const store = require('../store');
const bus = require('../events');
const { auth, allow } = require('../middleware/auth');

function record(evt) {
  const d = store.get();
  d.audit.push({
    id: store.nextId('audit'),
    at: new Date().toISOString(),
    actor: evt.actor || 'system',
    actorRole: evt.actorRole || null,
    action: evt.action,
    entity: evt.entity || null,
    entityId: evt.entityId ?? null,
    detail: evt.detail || null,
  });
  store.save();
}
bus.on('audit', record);

const router = express.Router();
router.get('/', auth, allow('admin'), (req, res) => {
  const { entity, actor, limit = 200 } = req.query;
  let rows = store.get().audit.slice().reverse();
  if (entity) rows = rows.filter(r => r.entity === entity);
  if (actor) rows = rows.filter(r => r.actor === actor);
  res.json(rows.slice(0, Math.min(+limit || 200, 1000)));
});

module.exports = { router, record };
