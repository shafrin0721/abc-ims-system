// Identity & Access service: credentials, roles, tokens.
const express = require('express');
const bcrypt = require('bcryptjs');
const store = require('../store');
const bus = require('../events');
const { auth, sign } = require('../middleware/auth');

function createUser({ username, password, role, staffId }) {
  const d = store.get();
  if (d.users.some(u => u.username === username)) throw Object.assign(new Error('Username already exists'), { status: 409 });
  d.users.push({ username, hash: bcrypt.hashSync(password, 10), role, staffId: staffId ?? null });
  store.save();
}
function removeUserByStaff(staffId) {
  const d = store.get();
  d.users = d.users.filter(u => u.staffId !== staffId);
  store.save();
}

const router = express.Router();
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = store.get().users.find(u => u.username === username);
  if (!user || !bcrypt.compareSync(password || '', user.hash)) {
    bus.emit('audit', { actor: username || 'unknown', action: 'LOGIN_FAILED' });
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  bus.emit('audit', { actor: user.username, actorRole: user.role, action: 'LOGIN' });
  res.json({ token: sign(user), user: { username: user.username, role: user.role, staffId: user.staffId } });
});
router.get('/me', auth, (req, res) => res.json(req.user));

module.exports = { router, createUser, removeUserByStaff };
