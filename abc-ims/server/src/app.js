// API gateway: single entry point, routes to services, central error handling.
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

require('./services/audit');                 // subscribe audit to the bus
const identity = require('./services/identity');
const patients = require('./services/patients');
const staff = require('./services/staff');
const imaging = require('./services/imaging');
const workflow = require('./services/workflow');
const diagnosis = require('./services/diagnosis');
const billing = require('./services/billing');
const history = require('./services/history');
const audit = require('./services/audit');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }); next(); });

  app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
  app.use('/api/auth', identity.router);
  app.use('/api/patients', patients.router);
  app.use('/api/staff', staff.router);
  app.use('/api/images', imaging.router);
  app.use('/api/workflow', workflow.router);
  app.use('/api/reports', diagnosis.router);
  app.use('/api/billing', billing.router);
  app.use('/api/history', history.router);
  app.use('/api/audit', audit.router);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint' }));

  // Serve the built React client (single-command run).
  const dist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, req, res, next) => {
    const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
    if (status >= 500) console.error(err);
    res.status(status).json({ error: err.message || 'Server error' });
  });
  return app;
}
module.exports = { createApp };
