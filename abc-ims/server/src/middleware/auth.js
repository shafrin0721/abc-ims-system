const jwt = require('jsonwebtoken');
const SECRET = process.env.IMS_JWT_SECRET || 'dev-only-secret-change-me';
const EXPIRES = '8h';

const sign = (user) => jwt.sign({ sub: user.username, role: user.role, staffId: user.staffId ?? null }, SECRET, { expiresIn: EXPIRES });

// API-gateway style token validation: one place that authenticates every request.
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const p = jwt.verify(token, SECRET);
    req.user = { username: p.sub, role: p.role, staffId: p.staffId };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Role-based access control (least privilege).
const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: `Role '${req.user.role}' is not permitted to do this` });

module.exports = { auth, allow, sign };
