import { createUser, transaction } from '../src/server/workspace/store.mjs';

try {
  await transaction((db) => createUser(db, { name: process.env.MYTASK_ADMIN_NAME, email: process.env.MYTASK_ADMIN_EMAIL, password: process.env.MYTASK_ADMIN_PASSWORD }));
  console.log('First administrator created. Sign in with the credentials you provided.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
