// Creates demo accounts for each role.
// Safe to run more than once: existing accounts are skipped, never duplicated.
// Usage: npm run seed
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const User = require('../src/models/User');

// Admin details come from .env so no admin password is stored in the code.
// Agent and customer are low-privilege demo accounts for testing and review.
const demoUsers = [
  {
    name: process.env.ADMIN_NAME || 'Admin',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    role: 'admin',
  },
  { name: 'Demo Agent', email: 'agent@example.com', password: 'Agent@2026', role: 'agent' },
  { name: 'Demo Customer', email: 'customer@example.com', password: 'Customer@2026', role: 'customer' },
];

async function seed() {
  const required = ['MONGO_URI', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];
  for (const key of required) {
    if (!process.env[key]) throw new Error(`${key} is missing in .env`);
  }

  await mongoose.connect(process.env.MONGO_URI);

  for (const data of demoUsers) {
    const existing = await User.findOne({ email: data.email.toLowerCase() });

    if (existing) {
      // Warn if the account exists with a different role than expected
      const note = existing.role === data.role ? '' : ` (WARNING: role is ${existing.role}, expected ${data.role})`;
      console.log(`skipped  ${data.role.padEnd(8)} ${data.email}${note}`);
      continue;
    }

    // User.create() runs the pre('save') hook, so the password gets hashed
    await User.create(data);
    console.log(`created  ${data.role.padEnd(8)} ${data.email}`);
  }
}

seed()
  .then(() => console.log('Seeding finished'))
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());