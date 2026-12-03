import { createUser, readStore, transaction } from '../src/server/workspace/store.mjs';

try {
  // When MYTASK_ADMIN_* are set, readStore() already provisions the admin; the transaction just persists it.
  const seeded = (await readStore()).users.length > 0;
  await transaction((db) => { if (!seeded) createUser(db, { name: process.env.MYTASK_ADMIN_NAME, email: process.env.MYTASK_ADMIN_EMAIL, password: process.env.MYTASK_ADMIN_PASSWORD }); });
  console.log('First administrator created. Sign in with the credentials you provided.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
