// Seeds demo users, staff and patients (only when the store is empty, or with --reset).
const store = require('./store');
const identity = require('./services/identity');

function seed({ force = false } = {}) {
  const d = store.get();
  if (!force && d.users.length) return false;
  if (force) store.reset();
  const mk = (name, address, role, username, password) => {
    const s = { id: store.nextId('staff'), name, address, role, username, createdAt: new Date().toISOString() };
    store.get().staff.push(s); identity.createUser({ username, password, role, staffId: s.id });
  };
  mk('System Administrator', '1 Head Office Rd, Colombo', 'admin', 'admin', 'admin123');
  mk('Dr. Nimali Silva', '22 Galle Rd, Colombo 03', 'doctor', 'doctor', 'doctor123');
  mk('Dr. Ruwan Perera', '8 Lake Dr, Kandy', 'radiologist', 'radiologist', 'radio123');
  mk('Kasun Fernando', '5 Temple Ln, Negombo', 'finance', 'finance', 'finance123');
  const now = new Date().toISOString();
  [['Amal Jayawardena', '14 Park St, Colombo 07', ['Persistent cough', 'Smoker'], ''],
   ['Sanduni Wickramasinghe', '3 Hill View, Kandy', ['Chronic headaches'], ''],
   ['Mohamed Rizwan', '77 Beach Rd, Galle', ['Suspected fracture (left wrist)'], '']]
    .forEach(([name, address, conditions, diagnosis]) =>
      store.get().patients.push({ id: store.nextId('patients'), name, address, conditions, diagnosis, createdAt: now, updatedAt: now }));
  store.save();
  return true;
}
module.exports = { seed };
if (require.main === module) {
  const done = seed({ force: process.argv.includes('--reset') });
  console.log(done ? 'Seeded demo data.' : 'Data already present; use --reset to rebuild.');
  setTimeout(() => process.exit(0), 200);
}
