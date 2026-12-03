import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createUser, applyAction, sessionUser, login, logout, workspaceSnapshot, downloadDocument, transaction, readStore } from '../../src/server/workspace/store.mjs';
import { ROLES, canUseFolder, canViewProject, projectMemberActivity } from '../../src/features/workspace/domain/policy.mjs';

function fixture() {
  const db = { users: [], sessions: [], projects: [], folders: [], documents: [], audit: [], notifications: [], loginAttempts: [] };
  const users = {};
  for (const role of ROLES) users[role] = createUser(db, { name: role, email: `${role.toLowerCase()}@example.test`, password: 'test-password-12345', role }, users.SUPER_ADMIN);
  const admin = users.SUPER_ADMIN;
  const project = applyAction(db, admin, 'projects.create', { name: 'Project A', eta: '2026-12-31', budget: 1000 });
  for (const role of ROLES.filter((r) => r !== 'SUPER_ADMIN')) {
    const teams = role.includes('QA') ? ['qa'] : role.includes('FRONTEND') ? ['frontend'] : role === 'PROJECT_MANAGER' ? [] : ['backend'];
    const supervisorRole = role === 'PROJECT_MANAGER' ? 'SUPER_ADMIN' : role === 'BACKEND_DEVELOPER' ? 'TEAM_LEAD' : role === 'QA_MEMBER' ? 'QA_LEAD' : 'PROJECT_MANAGER';
    applyAction(db, admin, 'projects.member', { projectId: project.id, userId: users[role].id, teams, reportsToId: users[supervisorRole].id, eta: '2026-12-20', reason: 'Initial assignment' });
  }
  return { db, users, admin, project, folder: (area) => db.folders.find((f) => f.projectId === project.id && f.area === area) };
}
function upload(folderId, extra = {}) { return { folderId, name: 'requirements.txt', content: Buffer.from('first version').toString('base64'), size: 13, type: 'Requirements', ...extra }; }
const forbidden = (fn) => assert.throws(fn, (error) => error.status === 403);

test('admin password reset enforces authorization, validates input, revokes sessions and never exposes credentials', () => {
  const { db, admin, users } = fixture();
  const target = users.BACKEND_DEVELOPER;
  const oldToken = login(db, target.email, 'test-password-12345').token;
  const adminToken = login(db, admin.email, 'test-password-12345').token;
  const password = 'replacement-password-123';
  const input = { userId: target.id, password, confirmPassword: password };
  const oldHash = target.passwordHash;
  for (const role of ROLES.filter((role) => role !== 'SUPER_ADMIN')) forbidden(() => applyAction(db, users[role], 'users.resetPassword', input));
  for (const invalid of ['', 'short', 'x'.repeat(129), null]) assert.throws(() => applyAction(db, admin, 'users.resetPassword', { ...input, password: invalid }), /12–128/);
  assert.throws(() => applyAction(db, admin, 'users.resetPassword', { ...input, confirmPassword: 'different' }), /do not match/);
  assert.throws(() => applyAction(db, admin, 'users.resetPassword', { ...input, userId: 'missing' }), /not found/);
  assert.equal(target.passwordHash, oldHash);
  assert.equal(sessionUser(db, oldToken).id, target.id);
  assert.deepEqual(applyAction(db, admin, 'users.resetPassword', input), { ok: true });
  assert.notEqual(target.passwordHash, oldHash);
  assert.throws(() => sessionUser(db, oldToken), /sign in/);
  assert.equal(sessionUser(db, adminToken).id, admin.id);
  assert.equal(login(db, target.email, 'test-password-12345').status, 401);
  assert.equal(login(db, target.email, password).user.id, target.id);
  const snapshot = JSON.stringify(workspaceSnapshot(db, admin));
  for (const secret of [password, target.passwordHash, target.salt]) {
    assert.equal(snapshot.includes(secret), false);
    assert.equal(JSON.stringify(db.audit).includes(secret), false);
  }
  applyAction(db, admin, 'users.resetPassword', { ...input, userId: admin.id });
  assert.throws(() => sessionUser(db, adminToken), /sign in/);
});

test('explicit reporting assignments isolate leads sharing a team and follow reassignment', () => {
  const { db, admin, users, project } = fixture();
  const lead2 = createUser(db, { name: 'Second lead', email: 'lead2@example.test', password: 'test-password-12345', role: 'TEAM_LEAD' }, admin);
  applyAction(db, admin, 'projects.member', { projectId: project.id, userId: lead2.id, teams: ['backend'], reportsToId: users.PROJECT_MANAGER.id, eta: project.eta, reason: 'Second team' });
  const dev = users.BACKEND_DEVELOPER;
  const entry = applyAction(db, dev, 'time.start', { projectId: project.id, team: 'backend' });
  assert.equal(workspaceSnapshot(db, lead2).directoryUsers.some((u) => u.id === dev.id), false);
  assert.equal(workspaceSnapshot(db, lead2).users.some((u) => u.id === dev.id), false);
  assert.equal(workspaceSnapshot(db, lead2).timeEntries.length, 0);
  applyAction(db, admin, 'projects.member', { projectId: project.id, userId: dev.id, teams: ['backend'], reportsToId: lead2.id, eta: project.eta, reason: 'Reporting change' });
  assert.equal(workspaceSnapshot(db, users.TEAM_LEAD).directoryUsers.some((u) => u.id === dev.id), false);
  assert.equal(workspaceSnapshot(db, users.TEAM_LEAD).timeEntries.length, 0);
  assert.equal(workspaceSnapshot(db, lead2).directoryUsers.some((u) => u.id === dev.id), true);
  assert.equal(workspaceSnapshot(db, lead2).timeEntries[0].id, entry.id);
  assert.equal(workspaceSnapshot(db, users.PROJECT_MANAGER).directoryUsers.some((u) => u.id === dev.id), true);
  assert.equal(db.audit.at(-1).newValue.reportsToId, lead2.id);
  applyAction(db, admin, 'projects.removeMember', { projectId: project.id, userId: lead2.id, reason: 'Lead removed' });
  assert.equal(project.members.find((m) => m.userId === dev.id).reportsToId, null);
  assert.equal(workspaceSnapshot(db, users.PROJECT_MANAGER).directoryUsers.some((u) => u.id === dev.id), false);
});

test('reporting assignment rejects invalid supervisors and supports unassigned existing resources', () => {
  const { db, admin, users, project } = fixture();
  const outsider = createUser(db, { name: 'Outside lead', email: 'outside-lead@example.test', password: 'test-password-12345', role: 'TEAM_LEAD' }, admin);
  const input = { projectId: project.id, userId: users.BACKEND_DEVELOPER.id, teams: ['backend'], eta: project.eta, reason: 'Supervisor selection' };
  for (const reportsToId of [users.BACKEND_DEVELOPER.id, users.QA_MEMBER.id, 'missing']) assert.throws(() => applyAction(db, admin, 'projects.member', { ...input, reportsToId }), /higher role/);
  assert.throws(() => applyAction(db, admin, 'projects.member', { ...input, reportsToId: outsider.id }), /assigned to this project/);
  applyAction(db, admin, 'projects.member', { ...input, reportsToId: '' });
  assert.equal(workspaceSnapshot(db, users.PROJECT_MANAGER).directoryUsers.some((u) => u.id === input.userId), false);
  assert.equal(workspaceSnapshot(db, admin).directoryUsers.some((u) => u.id === input.userId), true);
});

test('only super admin can add or remove project membership', () => {
  const { db, users, project } = fixture();
  for (const role of ROLES.filter((role) => role !== 'SUPER_ADMIN')) {
    forbidden(() => applyAction(db, users[role], 'projects.member', { projectId: project.id, userId: users.BACKEND_DEVELOPER.id, teams: ['backend'], eta: '2026-12-01', reason: 'Assignment' }));
    forbidden(() => applyAction(db, users[role], 'projects.removeMember', { projectId: project.id, userId: users.BACKEND_DEVELOPER.id, reason: 'Removal' }));
    assert.equal(workspaceSnapshot(db, users[role]).projects[0].canAssign, false);
  }
});

test('timers use server timestamps, allow one running entry, and enforce hierarchy visibility', () => {
  const { db, admin, users, project } = fixture();
  const dev = users.BACKEND_DEVELOPER;
  const input = { projectId: project.id, team: 'backend', note: 'API implementation', startedAt: '2000-01-01' };
  const entry = applyAction(db, dev, 'time.start', input);
  assert.notEqual(entry.startedAt, input.startedAt);
  assert.equal(entry.userId, dev.id);
  assert.throws(() => applyAction(db, dev, 'time.start', input), (error) => error.status === 409);
  forbidden(() => applyAction(db, admin, 'time.start', input));
  forbidden(() => applyAction(db, users.FRONTEND_DEVELOPER, 'time.start', input));
  for (const role of ['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'BACKEND_DEVELOPER']) assert.equal(workspaceSnapshot(db, users[role]).timeEntries.length, 1, role);
  for (const role of ['FRONTEND_DEVELOPER', 'QA_MEMBER', 'QA_LEAD']) assert.equal(workspaceSnapshot(db, users[role]).timeEntries.length, 0, role);
  forbidden(() => applyAction(db, users.FRONTEND_DEVELOPER, 'time.stop', { entryId: entry.id }));
  applyAction(db, dev, 'time.stop', { entryId: entry.id, endedAt: '2000-01-01' });
  assert.ok(Date.parse(entry.endedAt) >= Date.parse(entry.startedAt));
  const endedAt = entry.endedAt;
  applyAction(db, dev, 'time.stop', { entryId: entry.id });
  assert.equal(entry.endedAt, endedAt);
  const other = applyAction(db, admin, 'projects.create', { name: 'Unassigned timer project', eta: '2026-12-31' });
  forbidden(() => applyAction(db, dev, 'time.start', { ...input, projectId: other.id }));
});

test('assignment changes and deactivation stop running timers without losing history', () => {
  const { db, admin, users, project } = fixture();
  const dev = users.BACKEND_DEVELOPER;
  const start = () => applyAction(db, dev, 'time.start', { projectId: project.id, team: 'backend', note: '' });
  const first = start();
  applyAction(db, admin, 'projects.member', { projectId: project.id, userId: dev.id, teams: ['backend', 'qa'], eta: project.eta, reason: 'Team change' });
  assert.equal(first.stopReason, 'Project assignment updated');
  const second = start();
  applyAction(db, admin, 'projects.removeMember', { projectId: project.id, userId: dev.id, reason: 'Project ended' });
  assert.ok(second.endedAt);
  assert.equal(workspaceSnapshot(db, dev).timeEntries.length, 2);
  forbidden(start);
  applyAction(db, admin, 'projects.member', { projectId: project.id, userId: dev.id, teams: ['backend'], eta: project.eta, reason: 'Return' });
  const third = start();
  applyAction(db, admin, 'users.deactivate', { userId: dev.id });
  assert.equal(third.stopReason, 'Account deactivated');
  assert.ok(third.endedAt);
});

test('user directory is scoped to managed projects and assigned lead teams', () => {
  const { db, users, admin, project } = fixture();
  const outsider = createUser(db, { name: 'Outside developer', email: 'outside@example.test', password: 'test-password-12345', role: 'BACKEND_DEVELOPER' }, admin);
  const other = applyAction(db, admin, 'projects.create', { name: 'Other project', eta: '2026-12-31' });
  applyAction(db, admin, 'projects.member', { projectId: other.id, userId: outsider.id, teams: ['backend'], eta: '2026-12-20', reason: 'Outside scope' });
  assert.equal(workspaceSnapshot(db, admin).directoryUsers.length, db.users.length);
  const pm = workspaceSnapshot(db, users.PROJECT_MANAGER).directoryUsers;
  assert.equal(pm.some((u) => u.id === outsider.id), false);
  assert.equal(pm.length, project.members.length);
  const lead = workspaceSnapshot(db, users.TEAM_LEAD).directoryUsers;
  assert.deepEqual(new Set(lead.map((u) => u.id)), new Set([users.TEAM_LEAD.id, users.BACKEND_DEVELOPER.id]));
  assert.equal(lead.every((u) => u.assignments.every((a) => a.projectId === project.id && a.teams.every((t) => t === 'backend'))), true);
  assert.equal(workspaceSnapshot(db, users.BACKEND_DEVELOPER).directoryUsers.length, 0);
  applyAction(db, admin, 'projects.removeMember', { projectId: project.id, userId: users.BACKEND_DEVELOPER.id, reason: 'Reassigned elsewhere' });
  assert.equal(workspaceSnapshot(db, users.TEAM_LEAD).directoryUsers.some((u) => u.id === users.BACKEND_DEVELOPER.id), false);
});

test('super admin can assign every role across teams while leads retain assignment limits', () => {
  const { db, users, admin, project } = fixture();
  for (const role of ROLES) {
    const member = applyAction(db, admin, 'projects.member', { projectId: project.id, userId: users[role].id, teams: ['backend', 'frontend', 'qa'], eta: '2026-12-20', reason: 'Cross-team resource' });
    assert.deepEqual(member.teams, ['backend', 'frontend', 'qa']);
  }
  assert.throws(() => applyAction(db, admin, 'projects.member', { projectId: project.id, userId: users.QA_MEMBER.id, teams: ['unknown'], eta: '2026-12-20', reason: 'Invalid team' }), /valid teams/);
  forbidden(() => applyAction(db, users.TEAM_LEAD, 'projects.member', { projectId: project.id, userId: admin.id, teams: ['backend'], eta: '2026-12-20', reason: 'Cannot assign admin' }));
});

test('activity tab shows only assigned project members and excludes administrator activity', () => {
  const project = { id: 'project-a', members: [{ userId: 'dev' }, { userId: 'pm' }, { userId: 'admin' }] };
  const events = [
    { id: 1, projectId: 'project-a', userId: 'dev', role: 'BACKEND_DEVELOPER' },
    { id: 2, projectId: 'project-a', userId: 'pm', role: 'PROJECT_MANAGER' },
    { id: 3, projectId: 'project-a', userId: 'admin', role: 'SUPER_ADMIN' },
    { id: 4, projectId: 'project-a', userId: 'former', role: 'QA_MEMBER' },
    { id: 5, projectId: 'project-b', userId: 'dev', role: 'BACKEND_DEVELOPER' },
    { id: 6, projectId: null, userId: 'dev', role: 'BACKEND_DEVELOPER' },
    { id: 7, projectId: 'project-a', userId: 'admin', role: 'ADMIN' },
  ];
  assert.deepEqual(projectMemberActivity(events, project).map((event) => event.id), [1, 2]);
  assert.deepEqual(projectMemberActivity(events, { ...project, members: [] }), []);
  assert.deepEqual(projectMemberActivity(events, null), []);
});

test('every role can edit its own profile without changing authority or another user', () => {
  const { db, users } = fixture();
  for (const role of ROLES) {
    const user = users[role];
    const result = applyAction(db, user, 'users.profile', { name: 'Updated name', skills: 'React, Node.js', avatar: '', role: 'SUPER_ADMIN', active: false });
    assert.equal(result.name, 'Updated name');
    assert.equal(result.skills, 'React, Node.js');
    assert.equal(user.role, role);
    assert.equal(user.active, true);
    assert.equal(result.passwordHash, undefined);
    forbidden(() => applyAction(db, user, 'users.profile', { userId: 'another-user', name: 'Other', skills: '' }));
    assert.throws(() => applyAction(db, user, 'users.profile', { name: 'Other', skills: '', avatar: 'data:image/svg+xml;base64,AAAA' }), /JPEG/);
  }
});

test('only super admin updates project specifications and lifecycle with validation and audit', () => {
  const { db, users, admin, project } = fixture();
  const input = { projectId: project.id, name: 'Updated project', description: 'New specification', eta: '2027-01-31', budget: 2500, currency: 'USD', status: 'On Hold' };
  for (const role of ROLES.filter((role) => role !== 'SUPER_ADMIN')) forbidden(() => applyAction(db, users[role], 'projects.update', input));
  assert.throws(() => applyAction(db, admin, 'projects.update', { ...input, status: 'Invalid' }), /valid project status/);
  assert.throws(() => applyAction(db, admin, 'projects.update', { ...input, eta: '2027-02-31' }), /valid project ETA/);
  const oldMemberEta = project.members[0].eta;
  applyAction(db, admin, 'projects.update', input);
  assert.equal(project.description, input.description);
  assert.equal(project.status, 'On Hold');
  assert.equal(project.members[0].eta, oldMemberEta);
  assert.equal(db.audit.at(-1).action, 'Project updated');
  assert.equal(db.audit.at(-1).oldValue.name, 'Project A');
  assert.equal(workspaceSnapshot(db, admin).projectStatuses.includes('Completed'), true);
});

test('project creation generates all eleven protected folders and refuses duplicate names', () => {
  const { db, admin, project, folder } = fixture();
  assert.equal(db.folders.filter((f) => f.projectId === project.id).length, 11);
  assert.throws(() => applyAction(db, admin, 'folders.rename', { folderId: folder('management').id, name: 'New' }), /cannot be renamed/);
  assert.throws(() => applyAction(db, admin, 'projects.create', { name: 'project a', eta: '2026-12-31' }), /already exists/);
});

test('client names persist on projects, can be edited or cleared, and reject invalid input', () => {
  const { db, admin } = fixture();
  const project = applyAction(db, admin, 'projects.create', { name: 'Client project', clientName: '  Acme Corporation  ', eta: '2026-12-31' });
  assert.equal(project.clientName, 'Acme Corporation');
  assert.equal(workspaceSnapshot(db, admin).projects.find((p) => p.id === project.id).clientName, 'Acme Corporation');
  const update = { projectId: project.id, name: project.name, description: '', eta: project.eta, budget: 0, currency: 'INR', status: 'Planning' };
  applyAction(db, admin, 'projects.update', update);
  assert.equal(project.clientName, 'Acme Corporation');
  applyAction(db, admin, 'projects.update', { ...update, clientName: 'New client' });
  assert.equal(db.audit.at(-1).oldValue.clientName, 'Acme Corporation');
  assert.equal(project.clientName, 'New client');
  applyAction(db, admin, 'projects.update', { ...update, clientName: '' });
  assert.equal(project.clientName, '');
  assert.throws(() => applyAction(db, admin, 'projects.update', { ...update, clientName: 'x'.repeat(161) }), /Client name/);
  assert.throws(() => applyAction(db, admin, 'projects.create', { name: 'Bad client', clientName: {}, eta: '2026-12-31' }), /Client name/);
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
  for (const role of ROLES.filter((role) => role !== 'SUPER_ADMIN')) forbidden(() => applyAction(db, users[role], 'projects.member', input));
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
  applyAction(db, admin, 'projects.member', { projectId: project.id, userId: dev2.id, teams: ['backend'], reportsToId: users.TEAM_LEAD.id, eta: '2026-12-01', reason: 'New team member' });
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
test('public registration creates a Super Admin, enforces rules, and can be disabled', () => {
  const db = { users: [], sessions: [], audit: [], loginAttempts: [] };
  const old = process.env.MYTASK_ALLOW_SIGNUP;
  try {
    delete process.env.MYTASK_ALLOW_SIGNUP;
    const first = createUser(db, { name: 'Ada', email: 'Ada@Example.test', password: 'eightchr' }, null, { selfRegister: true });
    assert.equal(first.role, 'SUPER_ADMIN');
    assert.equal(first.email, 'ada@example.test');
    const second = createUser(db, { name: 'Bob', email: 'bob@example.test', password: 'eightchr', role: 'QA_MEMBER' }, null, { selfRegister: true });
    assert.equal(second.role, 'SUPER_ADMIN', 'client-supplied role is ignored');
    assert.throws(() => createUser(db, { name: 'Bob', email: 'bob@example.test', password: 'eightchr' }, null, { selfRegister: true }), (e) => e.status === 409);
    assert.throws(() => createUser(db, { name: 'Cy', email: 'cy@example.test', password: 'short' }, null, { selfRegister: true }), (e) => e.status === 400);
    assert.equal(login(db, 'ada@example.test', 'eightchr').user.role, 'SUPER_ADMIN');
    process.env.MYTASK_ALLOW_SIGNUP = 'false';
    assert.throws(() => createUser(db, { name: 'Di', email: 'di@example.test', password: 'eightchr' }, null, { selfRegister: true }), (e) => e.status === 403);
  } finally { if (old === undefined) delete process.env.MYTASK_ALLOW_SIGNUP; else process.env.MYTASK_ALLOW_SIGNUP = old; }
});
// Supply the test account's password at run time (MYTASK_TEST_STATIC_PASSWORD); it is never stored in the repository.
const STATIC_PASSWORD = process.env.MYTASK_TEST_STATIC_PASSWORD;
test('static test Super Admin signs in with a stateless session and can be disabled', { skip: !STATIC_PASSWORD && 'set MYTASK_TEST_STATIC_PASSWORD to run' }, () => {
  const old = { flag: process.env.MYTASK_STATIC_LOGIN, secret: process.env.MYTASK_SESSION_SECRET };
  const fresh = () => ({ users: [], sessions: [], audit: [], loginAttempts: [] });
  try {
    delete process.env.MYTASK_STATIC_LOGIN; delete process.env.MYTASK_SESSION_SECRET;
    const result = login(fresh(), 'tanmay.rudra@codeclouds.in', STATIC_PASSWORD);
    assert.ok(!result.error && result.token.startsWith('static.'));
    // A different (empty) store, as on another serverless instance, still accepts the signed token after seeding.
    const other = fresh(); login(other, 'tanmay.rudra@codeclouds.in', STATIC_PASSWORD);
    assert.equal(sessionUser(other, result.token).role, 'SUPER_ADMIN');
    const [prefix, expires, signature] = result.token.split('.');
    assert.throws(() => sessionUser(other, `${prefix}.${Number(expires) + 1}.${signature}`), (e) => e.status === 401);
    assert.throws(() => sessionUser(other, `${prefix}.${Date.now() - 1}.${signature}`), (e) => e.status === 401);
    assert.equal(login(fresh(), 'tanmay.rudra@codeclouds.in', 'wrong-password').status, 401);
    process.env.MYTASK_STATIC_LOGIN = 'false';
    assert.equal(login(fresh(), 'tanmay.rudra@codeclouds.in', STATIC_PASSWORD).status, 401);
    assert.throws(() => sessionUser(other, result.token), (e) => e.status === 401);
  } finally { for (const [key, value] of [['MYTASK_STATIC_LOGIN', old.flag], ['MYTASK_SESSION_SECRET', old.secret]]) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } }
});
