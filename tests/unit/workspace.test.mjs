import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createUser, applyAction, sessionUser, login, logout, workspaceSnapshot, downloadDocument, transaction, readStore } from '../../src/server/workspace/store.mjs';
import { ROLES, canUseFolder, canViewProject } from '../../src/features/workspace/domain/policy.mjs';

function fixture() {
  const db = { users: [], sessions: [], projects: [], folders: [], documents: [], audit: [], notifications: [], loginAttempts: [] };
  const users = {};
  for (const role of ROLES) users[role] = createUser(db, { name: role, email: `${role.toLowerCase()}@example.test`, password: 'test-password-12345', role }, users.SUPER_ADMIN);
  const admin = users.SUPER_ADMIN;
  const project = applyAction(db, admin, 'projects.create', { name: 'Project A', eta: '2026-12-31', budget: 1000 });
  for (const role of ROLES.filter((r) => r !== 'SUPER_ADMIN')) {
    const teams = role.includes('QA') ? ['qa'] : role.includes('FRONTEND') ? ['frontend'] : role === 'PROJECT_MANAGER' ? [] : ['backend'];
    applyAction(db, admin, 'projects.member', { projectId: project.id, userId: users[role].id, teams, eta: '2026-12-20', reason: 'Initial assignment' });
  }
  return { db, users, admin, project, folder: (area) => db.folders.find((f) => f.projectId === project.id && f.area === area) };
}
function upload(folderId, extra = {}) { return { folderId, name: 'requirements.txt', content: Buffer.from('first version').toString('base64'), size: 13, type: 'Requirements', ...extra }; }
const forbidden = (fn) => assert.throws(fn, (error) => error.status === 403);

test('project creation generates all eleven protected folders and refuses duplicate names', () => {
  const { db, admin, project, folder } = fixture();
  assert.equal(db.folders.filter((f) => f.projectId === project.id).length, 11);
  assert.throws(() => applyAction(db, admin, 'folders.rename', { folderId: folder('management').id, name: 'New' }), /cannot be renamed/);
  assert.throws(() => applyAction(db, admin, 'projects.create', { name: 'project a', eta: '2026-12-31' }), /already exists/);
});
test('all seven roles are project scoped and deny access to an unrelated project', () => {
  const { db, admin, users } = fixture();
  const other = applyAction(db, admin, 'projects.create', { name: 'Project B', eta: '2026-12-31' });
  for (const role of ROLES) assert.equal(canViewProject(users[role], other), role === 'SUPER_ADMIN', role);
  const secret = db.folders.find((f) => f.projectId === other.id);
  for (const role of ROLES.filter((r) => r !== 'SUPER_ADMIN')) {
    forbidden(() => applyAction(db, users[role], 'documents.upload', upload(secret.id)));
    assert.equal(workspaceSnapshot(db, users[role]).projects.some((p) => p.id === other.id), false);
  }
});
test('backend developer can upload team docs but cannot approve, archive, manage users, or read management data', () => {
  const { db, users, project, folder } = fixture();
  const dev = users.BACKEND_DEVELOPER;
  assert.equal(canUseFolder(dev, project, folder('management')), false);
  assert.equal(canUseFolder(dev, project, folder('frontend'), 'upload'), false);
  const doc = applyAction(db, dev, 'documents.upload', upload(folder('backend').id));
  forbidden(() => applyAction(db, dev, 'documents.status', { documentId: doc.id, status: 'Approved' }));
  forbidden(() => applyAction(db, dev, 'documents.archive', { documentId: doc.id }));
  forbidden(() => applyAction(db, dev, 'users.create', { name: 'Fake admin' }));
  const snapshot = workspaceSnapshot(db, dev);
  assert.equal(snapshot.projects[0].budget, undefined);
  assert.equal(snapshot.audit.every((e) => e.userId === dev.id), true);
});
test('new authority matrix prevents PM assigning developers and leads assigning outside their teams', () => {
  const { db, users, project } = fixture();
  const input = { projectId: project.id, userId: users.BACKEND_DEVELOPER.id, teams: ['backend'], eta: '2026-12-01', reason: 'Work assigned' };
  forbidden(() => applyAction(db, users.PROJECT_MANAGER, 'projects.member', input));
  assert.doesNotThrow(() => applyAction(db, users.TEAM_LEAD, 'projects.member', input));
  forbidden(() => applyAction(db, users.QA_LEAD, 'projects.member', input));
  forbidden(() => applyAction(db, users.TEAM_LEAD, 'projects.member', { ...input, userId: users.FRONTEND_DEVELOPER.id, teams: ['frontend'] }));
  forbidden(() => applyAction(db, users.PROJECT_MANAGER, 'projects.member', { ...input, userId: users.PROJECT_MANAGER.id, teams: [] }));
});
test('document replacement retains exact bytes, versions, comments, archive and restore history', () => {
  const { db, admin, folder } = fixture();
  const doc = applyAction(db, admin, 'documents.upload', upload(folder('requirements').id));
  applyAction(db, admin, 'documents.comment', { documentId: doc.id, text: 'Review the scope.' });
  applyAction(db, admin, 'documents.status', { documentId: doc.id, status: 'Approved' });
  applyAction(db, admin, 'documents.upload', upload(folder('requirements').id, { documentId: doc.id, content: Buffer.from('second').toString('base64'), size: 6 }));
  const stored = db.documents[0];
  assert.equal(stored.versions.length, 2);
  assert.equal(stored.versions[0].status, 'Superseded');
  assert.equal(stored.status, 'Draft');
  assert.equal(stored.comments.length, 1);
  assert.equal(Buffer.from(downloadDocument(db, admin, doc.id, 1).content, 'base64').toString(), 'first version');
  applyAction(db, admin, 'documents.archive', { documentId: doc.id });
  assert.equal(stored.status, 'Archived');
  applyAction(db, admin, 'documents.restore', { documentId: doc.id });
  assert.equal(stored.status, 'Draft');
  assert.equal(workspaceSnapshot(db, admin).documents[0].versions[0].content, undefined);
  assert.ok(db.audit.some((e) => e.action === 'File downloaded'));
});
test('duplicates and cross-project moves are rejected; explicit grants still require membership', () => {
  const { db, admin, users, folder, project } = fixture();
  const doc = applyAction(db, admin, 'documents.upload', upload(folder('management').id));
  assert.throws(() => applyAction(db, admin, 'documents.upload', upload(folder('management').id)), /already exists/);
  const other = applyAction(db, admin, 'projects.create', { name: 'Other', eta: '2026-12-31' });
  assert.throws(() => applyAction(db, admin, 'documents.move', { documentId: doc.id, folderId: db.folders.find((f) => f.projectId === other.id).id }), /between projects/);
  const dev = users.BACKEND_DEVELOPER;
  applyAction(db, admin, 'folders.permissions', { folderId: folder('management').id, readers: [dev.id] });
  assert.equal(canUseFolder(dev, project, folder('management')), true);
  applyAction(db, admin, 'projects.removeMember', { projectId: project.id, userId: dev.id, reason: 'Project ended' });
  forbidden(() => downloadDocument(db, dev, doc.id, 1));
});
test('restore cannot create duplicate active documents', () => {
  const { db, admin, folder } = fixture();
  const doc = applyAction(db, admin, 'documents.upload', upload(folder('requirements').id));
  applyAction(db, admin, 'documents.archive', { documentId: doc.id });
  applyAction(db, admin, 'documents.upload', upload(folder('requirements').id));
  assert.throws(() => applyAction(db, admin, 'documents.restore', { documentId: doc.id }), (error) => error.status === 409);
});
test('task reassignment revokes old assignee access immediately and preserves attribution and nested evidence', () => {
  const { db, admin, users, project, folder } = fixture();
  const dev2 = createUser(db, { name: 'Second developer', email: 'second@example.test', password: 'test-password-12345', role: 'BACKEND_DEVELOPER' }, admin);
  applyAction(db, users.TEAM_LEAD, 'projects.member', { projectId: project.id, userId: dev2.id, teams: ['backend'], eta: '2026-12-01', reason: 'New team member' });
  const task = applyAction(db, users.TEAM_LEAD, 'folders.create', { parentId: folder('tasks').id, name: 'TASK-001_Login_API', taskId: 'TASK-001', team: 'backend', assigneeId: users.BACKEND_DEVELOPER.id, eta: '2026-12-01' });
  const nested = applyAction(db, users.BACKEND_DEVELOPER, 'folders.create', { parentId: task.id, name: 'Evidence' });
  const doc = applyAction(db, users.BACKEND_DEVELOPER, 'documents.upload', upload(nested.id));
  applyAction(db, users.TEAM_LEAD, 'folders.reassign', { folderId: task.id, assigneeId: dev2.id, eta: '2026-12-05', reason: 'Capacity change' });
  forbidden(() => downloadDocument(db, users.BACKEND_DEVELOPER, doc.id, 1));
  assert.equal(downloadDocument(db, dev2, doc.id, 1).uploadedBy, users.BACKEND_DEVELOPER.id);
  assert.ok(db.notifications.some((n) => n.userId === dev2.id));
  assert.ok(db.audit.some((e) => e.action === 'Task attachment assignment changed'));
});
test('PM replacement and user deactivation revoke live sessions and project access', () => {
  const { db, admin, users, project } = fixture();
  const pm2 = createUser(db, { name: 'New PM', email: 'pm2@example.test', password: 'test-password-12345', role: 'PROJECT_MANAGER' }, admin);
  const { token } = login(db, users.PROJECT_MANAGER.email, 'test-password-12345');
  applyAction(db, admin, 'projects.member', { projectId: project.id, userId: pm2.id, teams: [], eta: '2026-12-01', reason: 'Handover' });
  assert.equal(workspaceSnapshot(db, sessionUser(db, token)).projects.length, 0);
  applyAction(db, admin, 'users.deactivate', { userId: users.PROJECT_MANAGER.id });
  assert.throws(() => sessionUser(db, token), (e) => e.status === 401);
});
test('authentication hashes passwords, rejects invalid logins, expires sessions and disallows second setup', () => {
  const { db, admin } = fixture();
  assert.notEqual(admin.passwordHash, 'test-password-12345');
  assert.equal(login(db, admin.email, 'incorrect').status, 401);
  const { token } = login(db, admin.email, 'test-password-12345');
  assert.equal(sessionUser(db, token).id, admin.id);
  assert.notEqual(db.sessions[0].hash, token);
  db.sessions[0].expiresAt = Date.now() - 1;
  assert.throws(() => sessionUser(db, token), (e) => e.status === 401);
  logout(db, token);
  assert.throws(() => sessionUser(db, token), (e) => e.status === 401);
  assert.throws(() => createUser(db, {}), /already complete/);
  for (let n = 0; n < 8; n++) login(db, admin.email, 'bad');
  assert.equal(login(db, admin.email, 'bad').status, 429);
});
test('disk transactions persist and serialize concurrent writes; failed writes roll back', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mytask-store-test-'));
  const oldDirectory = process.env.MYTASK_DATA_DIR;
  process.env.MYTASK_DATA_DIR = directory;
  try {
    await Promise.all(Array.from({ length: 5 }, (_, i) => transaction((db) => { db.notifications.push({ id: i }); })));
    assert.equal((await readStore()).notifications.length, 5);
    await assert.rejects(transaction((db) => { db.notifications = []; throw new Error('Rollback'); }));
    assert.equal((await readStore()).notifications.length, 5);
  } finally { if (oldDirectory) process.env.MYTASK_DATA_DIR = oldDirectory; else delete process.env.MYTASK_DATA_DIR; assert.ok(path.resolve(directory).startsWith(path.join(os.tmpdir(), 'mytask-store-test-'))); await rm(directory, { recursive: true, force: true }); }
});
