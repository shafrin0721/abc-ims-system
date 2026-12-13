// End-to-end smoke test of the API (uses a temporary data file and upload dir).
const os = require('os'), path = require('path'), fs = require('fs'), assert = require('assert');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ims-'));
process.env.IMS_DATA_FILE = path.join(tmp, 'ims.json');
process.env.IMS_UPLOAD_DIR = path.join(tmp, 'uploads');
const { createApp } = require('../src/app');
const { seed } = require('../src/seed');

(async () => {
  seed({ force: true });
  const server = createApp().listen(0); const base = `http://localhost:${server.address().port}/api`;
  const call = async (m, p, body, tok, form) => {
    const r = await fetch(base + p, { method: m, headers: { ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(form || !body ? {} : { 'Content-Type': 'application/json' }) }, body: form || (body ? JSON.stringify(body) : undefined) });
    const ct = r.headers.get('content-type') || ''; return { status: r.status, body: ct.includes('json') ? await r.json() : await r.arrayBuffer() };
  };
  const login = async (u, p) => (await call('POST', '/auth/login', { username: u, password: p })).body.token;
  let n = 0; const ok = (name) => console.log(`  ✓ ${++n}. ${name}`);

  assert.equal((await call('GET', '/patients')).status, 401); ok('unauthenticated request rejected');
  assert.equal((await call('POST', '/auth/login', { username: 'admin', password: 'x' })).status, 401); ok('bad password rejected');
  const admin = await login('admin', 'admin123'), doc = await login('doctor', 'doctor123'), rad = await login('radiologist', 'radio123'), fin = await login('finance', 'finance123');

  let r = await call('POST', '/patients', { name: 'Test Patient', address: '1 Test St', conditions: 'cough, fever' }, doc);
  assert.equal(r.status, 201); const pid = r.body.id; assert(pid > 1000); ok('doctor creates patient with numeric ID ' + pid);
  assert.equal((await call('POST', '/patients', { name: 'X', address: 'Y' }, rad)).status, 403); ok('radiologist cannot create patient (RBAC)');
  assert.equal((await call('POST', '/patients', { name: '', address: 'Y' }, doc)).status, 400); ok('validation: name required');
  assert.equal((await call('GET', '/patients/count', null, fin)).body.count, 4); ok('patient count = 4');

  r = await call('POST', '/staff', { name: 'New Rad', address: 'Addr', role: 'radiologist', username: 'newrad', password: 'secret1' }, admin);
  assert.equal(r.status, 201); const sid = r.body.id; assert.equal((await login('newrad', 'secret1')) !== undefined, true); ok('admin creates staff with login');
  assert.equal((await call('POST', '/staff', { name: 'Dup', address: 'A', role: 'doctor', username: 'newrad', password: 'secret1' }, admin)).status, 409); ok('duplicate username rejected');
  assert.equal((await call('DELETE', '/staff/' + sid, null, admin)).status, 200); ok('admin deletes staff');

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');
  const form = new FormData(); form.append('file', new Blob([png], { type: 'image/png' }), 'scan.png');
  form.append('patientId', pid); form.append('modality', 'MRI'); form.append('disease', 'Brain cancer');
  r = await call('POST', '/images', null, rad, form); assert.equal(r.status, 201); const iid = r.body.id; ok('radiologist uploads classified MRI image');
  const bad = new FormData(); bad.append('file', new Blob(['x']), 'evil.exe'); bad.append('patientId', pid); bad.append('modality', 'CT'); bad.append('disease', 'Other');
  assert.equal((await call('POST', '/images', null, rad, bad)).status, 400); ok('non-image upload rejected');
  r = await call('GET', `/images/${iid}/file`, null, rad); assert.equal(r.status, 200); assert.equal(Buffer.from(r.body).length, png.length); ok('image file retrieved intact');
  assert.equal((await call('GET', `/images/${iid}/file`)).status, 401); ok('image file requires auth');

  r = await call('POST', '/reports', { patientId: pid, imageId: iid, findings: 'Mass in left lobe', diagnosis: 'Suspected glioma' }, rad);
  assert.equal(r.status, 201); const rid = r.body.id; assert.equal(r.body.status, 'DRAFT'); ok('radiologist drafts report');
  assert.equal((await call('POST', `/reports/${rid}/confirm`, null, fin)).status, 403); ok('finance cannot confirm report');
  assert.equal((await call('POST', `/reports/${rid}/confirm`, null, doc)).status, 200); ok('doctor confirms report');
  assert.equal((await call('POST', `/reports/${rid}/confirm`, null, doc)).status, 409); ok('double confirm rejected');
  assert.equal((await call('PUT', `/reports/${rid}`, { findings: 'x' }, doc)).status, 409); ok('confirmed report is immutable');

  r = await call('GET', '/patients/' + pid, null, doc); assert.equal(r.body.diagnosis, 'Suspected glioma'); ok('patient diagnosis updated by confirmation');
  // MRI upload 300 + draft 60 + confirm 120 = 480
  assert.equal(r.body.totalCost, 480); ok('patient total cost = 480 (300+60+120)');
  r = await call('GET', '/billing/summary', null, fin); assert.equal(r.body.groupTotal, 480); assert.equal(r.body.patientCount, 4); ok('group total cost = 480, 4 patients');
  assert.equal((await call('GET', '/billing/summary', null, rad)).status, 403); ok('radiologist cannot view group billing');

  r = await call('GET', '/history/' + pid, null, doc); const ats = r.body.events.map(e => e.at);
  assert.deepEqual(ats, [...ats].sort()); assert(r.body.events.length >= 4); ok('patient history is date-ordered (' + r.body.events.length + ' events)');
  assert.equal((await call('DELETE', '/patients/' + pid, null, admin)).status, 409); ok('patient with confirmed records cannot be deleted (retention)');
  r = await call('POST', '/patients', { name: 'Temp', address: 'Temp' }, admin); assert.equal((await call('DELETE', '/patients/' + r.body.id, null, admin)).status, 200); ok('patient without records can be deleted');
  r = await call('GET', '/audit', null, admin); assert(r.body.length > 10); assert.equal((await call('GET', '/audit', null, doc)).status, 403); ok('audit log recorded and admin-only');

  console.log(`\nAll ${n} checks passed.`); server.close(); setTimeout(() => process.exit(0), 300);
})().catch(e => { console.error('\nFAILED:', e); process.exit(1); });
