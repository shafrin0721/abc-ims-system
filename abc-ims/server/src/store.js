// Tiny JSON-file persistence layer. Each service owns its own collection(s);
// no service reads another service's collection directly (they call each
// other's exported functions), mirroring "service-owned data" in the design.
const fs = require('fs');
const path = require('path');

const DATA_FILE = process.env.IMS_DATA_FILE || path.join(__dirname, '..', 'data', 'ims.json');

const EMPTY = () => ({
  counters: { patients: 1000, staff: 100, images: 0, tasks: 0, reports: 0, charges: 0, audit: 0 },
  users: [], patients: [], staff: [], images: [], tasks: [], reports: [], charges: [], audit: [],
});

let db = null;
let writing = false;
let dirty = false;

function load() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (fs.existsSync(DATA_FILE)) {
    db = { ...EMPTY(), ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) };
  } else {
    db = EMPTY();
  }
  return db;
}

function get() { return db || load(); }

function reset() { db = EMPTY(); save(); return db; }

// Write-behind with atomic rename so a crash never leaves a half-written file.
function save() {
  dirty = true;
  if (writing) return;
  writing = true;
  setImmediate(function flush() {
    dirty = false;
    const tmp = DATA_FILE + '.tmp';
    try {
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
      fs.renameSync(tmp, DATA_FILE);
    } catch (e) { console.error('Persist failed:', e.message); }
    if (dirty) return setImmediate(flush);
    writing = false;
  });
}

function nextId(counter) { const d = get(); d.counters[counter] += 1; return d.counters[counter]; }

module.exports = { get, save, reset, nextId, DATA_FILE };
