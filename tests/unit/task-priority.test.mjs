import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, workspaceSnapshot } from '../../src/server/workspace/store.mjs';
import { compareTaskPriority } from '../../src/features/workspace/domain/tasks.mjs';

test('task priority and ETA survive creation, snapshot and column moves', () => {
  const user = { id: 'pm', role: 'PROJECT_MANAGER', active: true, name: 'Manager' };
  const project = { id: 'project', managerId: user.id, members: [{ userId: user.id, teams: [] }] };
  const db = { users: [user], projects: [project], folders: [], documents: [], audit: [], notifications: [] };
  const input = { projectId: project.id, title: 'Delivery', priority: 'High', eta: '2026-12-31' };
  for (const invalid of [{ priority: 'invalid' }, { eta: '' }, { eta: '2026-02-30' }]) {
    assert.throws(() => applyAction(db, user, 'tasks.create', { ...input, ...invalid }), (error) => error.status === 400);
  }
  const task = applyAction(db, user, 'tasks.create', input);
  applyAction(db, user, 'tasks.status', { taskId: task.id, status: 'In progress' });
  const saved = workspaceSnapshot(db, user).tasks[0];
  assert.equal(saved.priority, 'High');
  assert.equal(saved.eta, '2026-12-31');
  assert.equal(saved.status, 'In progress');
  const change = { taskId: task.id, priority: 'Urgent' };
  assert.throws(() => applyAction(db, { ...user, id: 'outsider' }, 'tasks.priority', change), (error) => error.status === 403);
  assert.throws(() => applyAction(db, { ...user, role: 'QA_MEMBER' }, 'tasks.priority', change), (error) => error.status === 403);
  assert.throws(() => applyAction(db, user, 'tasks.priority', { ...change, priority: 'invalid' }), (error) => error.status === 400);
  assert.equal(task.priority, 'High');
  applyAction(db, user, 'tasks.priority', change);
  assert.equal(workspaceSnapshot(db, user).tasks[0].priority, 'Urgent');
  assert.equal(task.eta, input.eta);
  assert.equal(task.status, 'In progress');
  assert.equal(db.audit.at(-1).oldValue, 'High');
  assert.equal(db.audit.at(-1).newValue, 'Urgent');
});

test('cards sort highest priority first with stable ties and a Medium fallback for existing tasks', () => {
  const tasks = [{ id: 'low', priority: 'Low' }, { id: 'old' }, { id: 'high', priority: 'High' }, { id: 'urgent', priority: 'Urgent' }, { id: 'medium', priority: 'Medium' }];
  assert.deepEqual([...tasks].sort(compareTaskPriority).map((task) => task.id), ['urgent', 'high', 'old', 'medium', 'low']);
  assert.equal(tasks[0].id, 'low');
});
