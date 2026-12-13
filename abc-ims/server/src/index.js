const { createApp } = require('./app');
const { seed } = require('./seed');
const PORT = process.env.PORT || 4000;
if (seed()) console.log('First run: seeded demo users and patients.');
createApp().listen(PORT, () => console.log(`ABC IMS running on http://localhost:${PORT}`));
