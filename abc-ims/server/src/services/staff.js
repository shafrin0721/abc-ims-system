// Staff service: owns medical staff accounts (and optionally their login).
const express = require('express');
const store = require('../store');
const bus = require('../events');
const identity = require('./identity');
const { auth, allow } = require('../middleware/auth');

const ROLES = ['doctor', 'radiologist', 'finance', 'admin'];
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const getStaff = (id) => store.get().staff.find(s => s.id === +id);

const router = express.Router();
router.use(auth);
router.get('/', (req, res) => res.json(store.get().staff));
router.get('/:id', (req, res, next) => { const s = getStaff(req.params.id); s ? res.json(s) : next(bad('Staff not found', 404)); });
router.post('/', allow('admin'), (req, res, next) => {
  try {
    const { name, address, role, username, password } = req.body || {};
    if (!name?.trim() || !address?.trim()) throw bad('Name and address are required');
    if (!ROLES.includes(role)) throw bad(`Role must be one of: ${ROLES.join(', ')}`);
    if ((username || password) && (!username || !password || password.length < 6)) throw bad('Login needs a username and a password of 6+ characters');
    const s = { id: store.nextId('staff'), name: name.trim(), address: address.trim(), role, username: username || null, createdAt: new Date().toISOString() };
    if (username) identity.createUser({ username, password, role, staffId: s.id });   // throws 409 on duplicate, before we persist staff
    store.get().staff.push(s); store.save();
    bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'CREATE', entity: 'staff', entityId: s.id });
    res.status(201).json(s);
  } catch (e) { next(e); }
});
router.put('/:id', allow('admin'), (req, res, next) => {
  const s = getStaff(req.params.id); if (!s) return next(bad('Staff not found', 404));
  const { name, address, role } = req.body || {};
  if (role && !ROLES.includes(role)) return next(bad('Invalid role'));
  if (name !== undefined && !name.trim()) return next(bad('Name is required'));
  Object.assign(s, { name: name?.trim() ?? s.name, address: address?.trim() ?? s.address, role: role ?? s.role });
  store.save();
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'UPDATE', entity: 'staff', entityId: s.id });
  res.json(s);
});
router.delete('/:id', allow('admin'), (req, res, next) => {
  const s = getStaff(req.params.id); if (!s) return next(bad('Staff not found', 404));
  if (s.username === req.user.username) return next(bad('You cannot delete your own account', 409));
  store.get().staff = store.get().staff.filter(x => x.id !== s.id); store.save();
  identity.removeUserByStaff(s.id);
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'DELETE', entity: 'staff', entityId: s.id });
  res.json({ deleted: s.id });
});

module.exports = { router, getStaff };
