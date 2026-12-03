import { mkdir, readFile, writeFile, rename, rm, rmdir } from 'node:fs/promises';
import path from 'node:path';
import { TASK_PRIORITIES } from '../../features/workspace/domain/tasks.mjs';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHash, createHmac } from 'node:crypto';
import { ROLES, STANDARD_FOLDERS, DOCUMENT_STATUSES, PROJECT_STATUSES, canViewProject, managesProject, canUseFolder, canViewAudit, canAssignMember, membership, publicUser, userDirectory, reportsUnder, canViewTeamMember } from '../../features/workspace/domain/policy.mjs';

export class WorkspaceError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function requireThat(condition, message = 'You do not have permission to perform this action.', status = 403) {
  if (!condition) throw new WorkspaceError(message, status);
}
const id = () => randomUUID();
const now = () => new Date().toISOString();
const timerRoles = ['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER', 'QA_MEMBER'];
function stopTimers(db, userId, projectId, reason) {
  for (const entry of db.timeEntries || []) {
    if (entry.userId === userId && !entry.endedAt && (!projectId || entry.projectId === projectId)) {
      entry.endedAt = now(); entry.stopReason = reason;
    }
  }
}
function clearReports(db, actor, project, supervisorId) {
  for (const member of project.members.filter((member) => member.reportsToId === supervisorId)) {
    member.reportsToId = null;
    audit(db, actor, project.id, 'Reporting assignment cleared', member.userId, supervisorId, null);
  }
}
function visibleTimeEntries(db, user) {
  return (db.timeEntries || []).filter((entry) => {
    if (user.role === 'SUPER_ADMIN' || entry.userId === user.id) return true;
    const project = db.projects.find((p) => p.id === entry.projectId);
    if (!canViewProject(user, project)) return false;
    return canViewTeamMember(user, project, entry.userId);
  }).map((entry) => ({ ...entry, user: publicUser(db.users.find((u) => u.id === entry.userId)), projectName: db.projects.find((p) => p.id === entry.projectId)?.name || entry.projectName })).reverse();
}
const emptyStore = () => ({ version: 1, users: [], sessions: [], projects: [], folders: [], documents: [], tasks: [], audit: [], notifications: [], loginAttempts: [] });
// Serverless hosts (Vercel) have a read-only project directory, so default the file store to /tmp there.
export function dataDirectory() { return path.resolve(process.env.MYTASK_DATA_DIR || (process.env.VERCEL ? '/tmp/mytask-data' : path.join(process.cwd(), '.mytask-data'))); }
// Durable storage for serverless hosts: an Upstash Redis (or Vercel KV) database reached over its REST API.
// Used automatically when its URL and token are present in the environment; otherwise the local file store is used.
const REDIS_KEY = () => process.env.MYTASK_REDIS_KEY || 'mytask:workspace';
function redisConfig() {
  // Accepts any <PREFIX>_REST_API_URL / <PREFIX>_REDIS_REST_URL with its matching _TOKEN, e.g. KV_REST_API_URL,
  // UPSTASH_REDIS_REST_URL, or STORAGE_REST_API_URL when the Vercel integration uses a custom prefix.
  for (const [name, url] of Object.entries(process.env)) {
    const match = name.match(/^(.*)(REST_API|REDIS_REST)_URL$/);
    const token = match && process.env[`${match[1]}${match[2]}_TOKEN`];
    if (url && token) return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}
async function redis(command) {
  const { url, token } = redisConfig();
  const response = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(command), cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) throw new WorkspaceError('Storage is unavailable. Please try again.', 503);
  return data.result;
}
// TEMPORARY test account: a fixed Super Admin whose password is stored only as a scrypt hash. Its session is a signed,
// stateless cookie, so sign-in works on serverless hosts even when the store is empty or not shared between instances.
// Remove this block (or set MYTASK_STATIC_LOGIN=false) before real use. Set MYTASK_SESSION_SECRET to harden the cookie.
const STATIC_ADMIN = { name: 'Tanmay Rudra', email: 'tanmay.rudra@codeclouds.in', salt: '7a6c34a336976351de7c9ea8216fd10c', passwordHash: '2a7a04adb43840838e256185650dea2d469bb260bfa7ab00aaaeed310199e8dfdc20fddc7b2bebe7da19ed060a126eb607a02f0b7970592c8c006438b0592fb3' };
const staticLoginEnabled = () => String(process.env.MYTASK_STATIC_LOGIN ?? 'true').trim().toLowerCase() !== 'false';
const staticSecret = () => process.env.MYTASK_SESSION_SECRET || `mytask-static-session:${STATIC_ADMIN.passwordHash}`;
const staticSignature = (expiresAt) => createHmac('sha256', staticSecret()).update(`${STATIC_ADMIN.email}|${expiresAt}`).digest('hex');
function seedStaticAdmin(db) {
  if (!staticLoginEnabled() || db.users.some((u) => u.email === STATIC_ADMIN.email)) return db;
  db.users.push({ id: 'static-super-admin', name: STATIC_ADMIN.name, email: STATIC_ADMIN.email, role: 'SUPER_ADMIN', active: true, salt: STATIC_ADMIN.salt, passwordHash: STATIC_ADMIN.passwordHash, createdAt: '2026-01-01T00:00:00.000Z' });
  return db;
}
function staticSessionUser(db, token) {
  const [prefix, expires, signature] = String(token || '').split('.');
  if (prefix !== 'static' || !staticLoginEnabled() || !(Number(expires) > Date.now()) || !signature) return null;
  const expected = Buffer.from(staticSignature(expires), 'hex');
  const given = Buffer.from(signature, 'hex');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return db.users.find((u) => u.email === STATIC_ADMIN.email && u.role === 'SUPER_ADMIN' && u.active) || null;
}
// Optional environment-provisioned Super Admin for hosts where the file store starts empty (e.g. a fresh deploy).
// Applies only while the workspace has no users; the password comes from the server environment, never source code.
function seedAdminFromEnvironment(db) {
  const { MYTASK_ADMIN_NAME: name, MYTASK_ADMIN_EMAIL: email, MYTASK_ADMIN_PASSWORD: password } = process.env;
  if (db.users.length || !name?.trim() || !email?.trim() || !password) return db;
  const salt = randomBytes(16).toString('hex');
  const user = { id: id(), name: name.trim(), email: email.trim().toLowerCase(), role: 'SUPER_ADMIN', active: true, salt, passwordHash: scryptSync(password, salt, 64).toString('hex'), createdAt: now() };
  db.users.push(user);
  audit(db, user, null, 'User created', user.id, null, publicUser(user));
  return db;
}
async function loadStore() {
  if (redisConfig()) { const raw = await redis(['GET', REDIS_KEY()]); return raw ? JSON.parse(raw) : emptyStore(); }
  try { return JSON.parse(await readFile(path.join(dataDirectory(), 'workspace.json'), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return emptyStore(); throw error; }
}
export async function readStore() { return seedStaticAdmin(seedAdminFromEnvironment(await loadStore())); }
// On Vercel without Redis each request can land on a different instance with its own /tmp, so stored accounts and
// sessions are unreliable. Flows that depend on them refuse to run (the stateless static test login is unaffected).
export const storageEphemeral = () => Boolean(process.env.VERCEL && !redisConfig() && !process.env.MYTASK_DATA_DIR);
const STORAGE_MISSING = 'Persistent storage is not configured. Connect an Upstash Redis database to this Vercel project, then redeploy.';
const LIMIT_BYTES = 100 * 1024 * 1024;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Redis lock with an expiry, released only by its owner, so crashed requests cannot block writes forever.
async function redisTransaction(work) {
  const token = id();
  const lock = `${REDIS_KEY()}:lock`;
  let acquired = false;
  for (let attempt = 0; attempt < 100 && !acquired; attempt++) {
    acquired = (await redis(['SET', lock, token, 'NX', 'PX', '15000'])) === 'OK';
    if (!acquired) await sleep(60);
  }
  requireThat(acquired, 'Storage is busy. Please try again.', 503);
  try {
    const db = await readStore();
    const result = await work(db);
    const content = JSON.stringify(db);
    requireThat(Buffer.byteLength(content) <= LIMIT_BYTES, 'Storage has reached its size limit.', 413);
    await redis(['SET', REDIS_KEY(), content]);
    return result;
  } finally { await redis(['EVAL', "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end", '1', lock, token]).catch(() => {}); }
}
// A filesystem lock also serializes mutations across Next.js workers on this machine.
export async function transaction(work) {
  if (redisConfig()) return redisTransaction(work);
  const directory = dataDirectory();
  await mkdir(directory, { recursive: true });
  const lock = path.join(directory, 'write.lock');
  let acquired = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { await mkdir(lock); acquired = true; break; }
    catch (error) { if (error.code !== 'EEXIST') throw error; await sleep(40); }
  }
  requireThat(acquired, 'Storage is busy. Please try again.', 503);
  const temporary = path.join(directory, `workspace-${id()}.tmp`);
  try {
    const db = await readStore();
    const result = await work(db);
    const content = JSON.stringify(db);
    requireThat(Buffer.byteLength(content) <= LIMIT_BYTES, 'Local storage has reached its 100 MB limit.', 413);
    await writeFile(temporary, content, { mode: 0o600 });
    await rename(temporary, path.join(directory, 'workspace.json'));
    return result;
  } finally { await rm(temporary, { force: true }); await rmdir(lock); }
}
export function textValue(value, label, max = 160) {
  requireThat(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, `${label} is required (maximum ${max} characters).`, 400);
  return value.trim();
}
function folderName(value) {
  const name = textValue(value, 'Folder name', 80);
  requireThat(/^[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u.test(name) && !name.endsWith('.'), 'Use letters, numbers, spaces, underscores, dots, or hyphens in folder names.', 400);
  return name;
}
function clientNameValue(value = '') {
  requireThat(typeof value === 'string' && value.trim().length <= 160, 'Client name must be at most 160 characters.', 400);
  return value.trim();
}
export function audit(db, user, projectId, action, resource, oldValue = null, newValue = null, team = null) {
  db.audit.push({ id: id(), userId: user.id, userName: user.name, role: user.role, projectId, resource, action, oldValue, newValue, team, timestamp: now() });
}
// Public self-registration creates Super Admin accounts. It is on by default and disabled with MYTASK_ALLOW_SIGNUP=false.
export const MIN_SIGNUP_PASSWORD = 8;
const signupEnabled = () => String(process.env.MYTASK_ALLOW_SIGNUP ?? 'true').trim().toLowerCase() !== 'false';
export const registrationOpen = () => signupEnabled() && !storageEphemeral();
export function createUser(db, input, actor = null, { selfRegister = false } = {}) {
  if (selfRegister) { requireThat(signupEnabled(), 'Account registration is disabled.', 403); requireThat(!storageEphemeral(), STORAGE_MISSING, 503); }
  else if (actor) requireThat(actor.role === 'SUPER_ADMIN');
  else requireThat(db.users.length === 0, 'Workspace setup is already complete.', 409);
  const minPassword = selfRegister ? MIN_SIGNUP_PASSWORD : 12;
  const name = textValue(input.name, 'Name');
  const email = textValue(input.email, 'Email', 254).toLowerCase();
  requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email address.', 400);
  requireThat(!db.users.some((u) => u.email === email), 'An account with that email already exists.', 409);
  requireThat(typeof input.password === 'string' && input.password.length >= minPassword && input.password.length <= 128, `Password must contain ${minPassword}–128 characters.`, 400);
  const role = actor && !selfRegister ? input.role : 'SUPER_ADMIN';
  requireThat(ROLES.includes(role), 'Select a valid role.', 400);
  const salt = randomBytes(16).toString('hex');
  const user = { id: id(), name, email, role, active: true, salt, passwordHash: scryptSync(input.password, salt, 64).toString('hex'), createdAt: now() };
  db.users.push(user);
  audit(db, actor || user, null, 'User created', user.id, null, publicUser(user));
  return user;
}
const tokenHash = (token) => createHash('sha256').update(token || '').digest('hex');
export function sessionUser(db, token) {
  const staticUser = staticSessionUser(db, token);
  if (staticUser) return staticUser;
  const session = db.sessions.find((s) => s.hash === tokenHash(token) && s.expiresAt > Date.now());
  const user = db.users.find((u) => u.id === session?.userId && u.active);
  requireThat(user, 'Please sign in to continue.', 401);
  return user;
}
export function login(db, email, password) {
  const normalized = String(email || '').trim().toLowerCase().slice(0, 254);
  db.loginAttempts = (db.loginAttempts || []).filter((a) => a.at > Date.now() - 15 * 60 * 1000);
  if (db.loginAttempts.filter((a) => a.email === normalized).length >= 8) return { error: 'Too many attempts. Try again in 15 minutes.', status: 429 };
  if (staticLoginEnabled() && normalized === STATIC_ADMIN.email && String(password || '').length <= 128) {
    const given = scryptSync(String(password || ''), STATIC_ADMIN.salt, 64);
    if (timingSafeEqual(given, Buffer.from(STATIC_ADMIN.passwordHash, 'hex'))) {
      const staticUser = seedStaticAdmin(db) && db.users.find((u) => u.email === STATIC_ADMIN.email && u.active);
      if (staticUser) {
        db.loginAttempts = db.loginAttempts.filter((a) => a.email !== normalized);
        const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
        return { token: `static.${expiresAt}.${staticSignature(expiresAt)}`, user: publicUser(staticUser) };
      }
    }
  }
  const user = db.users.find((u) => u.email === normalized && u.active);
  const candidate = scryptSync(String(password || '').slice(0, 128), user?.salt || 'missing-account', 64);
  if (!user || !timingSafeEqual(candidate, Buffer.from(user.passwordHash, 'hex'))) {
    db.loginAttempts.push({ email: normalized, at: Date.now() });
    return { error: 'Email or password is incorrect.', status: 401 };
  }
  db.loginAttempts = db.loginAttempts.filter((a) => a.email !== normalized);
  requireThat(!storageEphemeral(), STORAGE_MISSING, 503);
  db.sessions = db.sessions.filter((s) => s.expiresAt > Date.now());
  const token = randomBytes(32).toString('hex');
  db.sessions.push({ hash: tokenHash(token), userId: user.id, expiresAt: Date.now() + 8 * 60 * 60 * 1000 });
  return { token, user: publicUser(user) };
}
export function logout(db, token) { db.sessions = db.sessions.filter((s) => s.hash !== tokenHash(token)); }
function projectFor(db, user, projectId) {
  const project = db.projects.find((p) => p.id === projectId);
  requireThat(canViewProject(user, project), 'Project not found or access denied.', 403);
  return project;
}
function folderFor(db, user, folderId, action = 'view') {
  const folder = db.folders.find((f) => f.id === folderId);
  requireThat(folder, 'Folder not found.', 404);
  const project = projectFor(db, user, folder.projectId);
  requireThat(canUseFolder(user, project, folder, action));
  return { folder, project };
}
function documentFor(db, user, documentId, action = 'view') {
  const document = db.documents.find((d) => d.id === documentId);
  requireThat(document, 'Document not found.', 404);
  return { document, ...folderFor(db, user, document.folderId, action) };
}
function safeDocument(document) {
  return { ...document, versions: document.versions.map(({ content, ...metadata }) => metadata) };
}
export function workspaceSnapshot(db, user) {
  const projects = db.projects.filter((p) => canViewProject(user, p));
  const projectIds = new Set(projects.map((p) => p.id));
  const folders = db.folders.filter((f) => projectIds.has(f.projectId) && canUseFolder(user, projects.find((p) => p.id === f.projectId), f));
  const folderIds = new Set(folders.map((f) => f.id));
  const peers = new Set(projects.flatMap((p) => p.members.filter((m) => canViewTeamMember(user, p, m.userId)).map((m) => m.userId)));
  return {
    user: publicUser(user), roles: ROLES, statuses: DOCUMENT_STATUSES, projectStatuses: PROJECT_STATUSES,
    directoryUsers: userDirectory(db, user),
    timeEntries: visibleTimeEntries(db, user), serverTime: now(),
    users: db.users.filter((u) => user.role === 'SUPER_ADMIN' || peers.has(u.id) || u.id === user.id).map(publicUser),
    projects: projects.map((p) => ({ ...p, members: p.members.filter((m) => canViewTeamMember(user, p, m.userId)), budget: ['SUPER_ADMIN', 'PROJECT_MANAGER'].includes(user.role) ? p.budget : undefined, canManage: managesProject(user, p), canAssign: user.role === 'SUPER_ADMIN' })),
    folders: folders.map((f) => ({ ...f, permissions: Object.fromEntries(['view', 'download', 'upload', 'create', 'rename', 'move', 'approve', 'archive', 'permissions', 'comment'].map((action) => [action, canUseFolder(user, projects.find((p) => p.id === f.projectId), f, action)])) })),
    documents: db.documents.filter((d) => folderIds.has(d.folderId)).map(safeDocument),
    tasks: (db.tasks || []).filter((task) => projectIds.has(task.projectId)).map((task) => ({ ...task, creatorName: db.users.find((person) => person.id === task.createdBy)?.name || 'Former member', assigneeName: db.users.find((person) => person.id === task.assigneeId)?.name || '', comments: (task.comments || []).map((comment) => ({ ...comment, userName: db.users.find((person) => person.id === comment.userId)?.name || 'Former member' })) })),
    audit: db.audit.filter((e) => user.role === 'SUPER_ADMIN' || (e.projectId && canViewAudit(user, projects.find((p) => p.id === e.projectId), e))).slice(-300).reverse(),
    notifications: db.notifications.filter((n) => n.userId === user.id).slice(-30).reverse(),
  };
}

export function applyAction(db, user, action, input) {
  if (action === 'users.resetPassword') {
    requireThat(user.active && user.role === 'SUPER_ADMIN');
    const target = db.users.find((person) => person.id === input.userId);
    requireThat(target, 'User not found.', 404);
    requireThat(typeof input.password === 'string' && input.password.length >= 12 && input.password.length <= 128, 'Password must contain 12–128 characters.', 400);
    requireThat(input.password === input.confirmPassword, 'Passwords do not match.', 400);
    const salt = randomBytes(16).toString('hex');
    const passwordHash = scryptSync(input.password, salt, 64).toString('hex');
    Object.assign(target, { salt, passwordHash });
    db.sessions = db.sessions.filter((session) => session.userId !== target.id);
    db.loginAttempts = (db.loginAttempts || []).filter((attempt) => attempt.email !== target.email);
    audit(db, user, null, 'Password reset', target.id);
    return { ok: true };
  }
  if (action === 'tasks.create') {
    requireThat(['PROJECT_MANAGER', 'TEAM_LEAD', 'BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role), 'Only project managers, team leads, and developers can create tasks.');
    const project = projectFor(db, user, input.projectId);
    const title = textValue(input.title, 'Task title', 160);
    const description = input.description ?? '';
    requireThat(typeof description === 'string' && description.length <= 1000, 'Task description must be at most 1000 characters.', 400);
    requireThat(TASK_PRIORITIES.includes(input.priority), 'Select a valid task priority.', 400);
    requireThat(typeof input.eta === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.eta) && Number.isFinite(Date.parse(input.eta)) && new Date(input.eta).toISOString().slice(0, 10) === input.eta, 'Enter a valid task ETA.', 400);
    const task = { id: id(), projectId: project.id, title, description: description.trim(), priority: input.priority, eta: input.eta, assigneeId: null, comments: [], status: 'New Task', order: (db.tasks || []).filter((entry) => entry.projectId === project.id && entry.status === 'New Task').length, createdBy: user.id, createdAt: now(), updatedAt: now() };
    (db.tasks ||= []).push(task);
    audit(db, user, project.id, 'Task created', task.id, null, { title: task.title, status: task.status, priority: task.priority, eta: task.eta });
    return task;
  }
  if (action === 'tasks.edit') {
    requireThat(user.active && ['PROJECT_MANAGER', 'TEAM_LEAD', 'BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role));
    const task = (db.tasks || []).find((entry) => entry.id === input.taskId); requireThat(task, 'Task not found.', 404);
    const project = projectFor(db, user, task.projectId); const title = textValue(input.title, 'Task title', 160); const description = input.description ?? '';
    requireThat(typeof description === 'string' && description.length <= 1000, 'Task description must be at most 1000 characters.', 400); requireThat(TASK_PRIORITIES.includes(input.priority), 'Select a valid task priority.', 400);
    requireThat(/^\d{4}-\d{2}-\d{2}$/.test(input.eta) && Number.isFinite(Date.parse(input.eta)), 'Enter a valid task ETA.', 400);
    Object.assign(task, { title, description: description.trim(), priority: input.priority, eta: input.eta, updatedAt: now() });
    if (input.assigneeId !== undefined) { requireThat(['PROJECT_MANAGER', 'TEAM_LEAD'].includes(user.role), 'Only project managers and team leads can assign tasks.'); const member = input.assigneeId ? project.members.find((entry) => entry.userId === input.assigneeId) : null; requireThat(!input.assigneeId || member, 'Select a project member.', 400); task.assigneeId = member?.userId || null; }
    audit(db, user, project.id, 'Task updated', task.id); return task;
  }
  if (action === 'tasks.assign') {
    requireThat(user.active && ['PROJECT_MANAGER', 'TEAM_LEAD'].includes(user.role)); const task = (db.tasks || []).find((entry) => entry.id === input.taskId); requireThat(task, 'Task not found.', 404); const project = projectFor(db, user, task.projectId);
    const member = project.members.find((entry) => entry.userId === input.assigneeId); requireThat(member, 'Select a project member.', 400); task.assigneeId = member.userId; task.updatedAt = now(); audit(db, user, project.id, 'Task assigned', task.id, null, member.userId); return task;
  }
  if (action === 'tasks.comment') {
    const task = (db.tasks || []).find((entry) => entry.id === input.taskId); requireThat(task, 'Task not found.', 404); const project = projectFor(db, user, task.projectId);
    requireThat(user.id === task.assigneeId || ['PROJECT_MANAGER', 'TEAM_LEAD', 'BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role), 'Only assigned users can comment on this task.'); const text = textValue(input.text, 'Comment', 2000); const comment = { id: id(), userId: user.id, text, createdAt: now() }; (task.comments ||= []).push(comment); audit(db, user, project.id, 'Task comment added', task.id, null, comment.id); return comment;
  }
  if (action === 'tasks.priority') {
    requireThat(user.active && ['PROJECT_MANAGER', 'TEAM_LEAD', 'BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role));
    const task = (db.tasks || []).find((entry) => entry.id === input.taskId);
    requireThat(task, 'Task not found.', 404);
    const project = projectFor(db, user, task.projectId);
    requireThat(TASK_PRIORITIES.includes(input.priority), 'Select a valid task priority.', 400);
    const previous = task.priority || 'Medium';
    task.priority = input.priority;
    task.updatedAt = now();
    audit(db, user, project.id, 'Task priority changed', task.id, previous, task.priority);
    return task;
  }
  if (action === 'tasks.status') {
    requireThat(['PROJECT_MANAGER', 'TEAM_LEAD', 'BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role), 'You do not have permission to move tasks.');
    const task = (db.tasks || []).find((entry) => entry.id === input.taskId);
    requireThat(task, 'Task not found.', 404);
    const project = projectFor(db, user, task.projectId);
    requireThat(['New Task', 'In progress', 'Cancel', 'Completed'].includes(input.status), 'Select a valid task status.', 400);
    const previous = task.status; task.status = input.status; task.order = (db.tasks || []).filter((entry) => entry.projectId === project.id && entry.status === input.status && entry.id !== task.id).length; task.updatedAt = now();
    audit(db, user, project.id, 'Task status changed', task.id, previous, task.status);
    return task;
  }
  if (action === 'tasks.reorder') {
    requireThat(user.active && ['PROJECT_MANAGER', 'TEAM_LEAD', 'BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role));
    requireThat(Array.isArray(input.taskIds) && input.taskIds.length <= 1000, 'Select a valid task order.', 400);
    const first = (db.tasks || []).find((entry) => entry.id === input.taskIds[0]);
    requireThat(first, 'Task not found.', 404);
    const project = projectFor(db, user, first.projectId);
    const tasks = db.tasks.filter((entry) => entry.projectId === project.id && entry.status === first.status);
    requireThat(tasks.length === input.taskIds.length && input.taskIds.every((taskId) => tasks.some((task) => task.id === taskId)), 'Tasks must belong to the same column.', 400);
    input.taskIds.forEach((taskId, order) => { db.tasks.find((entry) => entry.id === taskId).order = order; });
    audit(db, user, project.id, 'Task order changed', first.id, null, input.taskIds);
    return { ok: true };
  }
  if (action === 'time.start') {
    requireThat(user.active && timerRoles.includes(user.role));
    const project = projectFor(db, user, input.projectId);
    requireThat(membership(user, project)?.teams.includes(input.team), 'Select one of your assigned teams.', 403);
    requireThat(!['Completed', 'Cancelled'].includes(project.status), 'Time cannot be started for a completed or cancelled project.', 400);
    requireThat(!(db.timeEntries || []).some((entry) => entry.userId === user.id && !entry.endedAt), 'Stop your running timer before starting another.', 409);
    requireThat(typeof (input.note || '') === 'string' && (input.note || '').length <= 500, 'Work description must be at most 500 characters.', 400);
    const entry = { id: id(), userId: user.id, projectId: project.id, projectName: project.name, team: input.team, note: (input.note || '').trim(), startedAt: now(), endedAt: null };
    (db.timeEntries ||= []).push(entry);
    audit(db, user, project.id, 'Work timer started', entry.id, null, { team: entry.team, note: entry.note }, entry.team);
    return entry;
  }
  if (action === 'time.stop') {
    const entry = (db.timeEntries || []).find((entry) => entry.id === input.entryId);
    requireThat(entry && entry.userId === user.id);
    if (!entry.endedAt) {
      entry.endedAt = now();
      audit(db, user, entry.projectId, 'Work timer stopped', entry.id, null, { startedAt: entry.startedAt, endedAt: entry.endedAt }, entry.team);
    }
    return entry;
  }
  if (action === 'users.profile') {
    requireThat(!input.userId || input.userId === user.id);
    const name = textValue(input.name, 'Name');
    requireThat(typeof input.skills === 'string' && input.skills.length <= 500, 'Technology skills must be at most 500 characters.', 400);
    const avatar = input.avatar ?? user.avatar ?? '';
    requireThat(typeof avatar === 'string' && avatar.length <= 180000, 'Profile photo is too large.', 400);
    if (avatar) {
      const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(avatar);
      requireThat(match, 'Use a JPEG, PNG, or WebP profile photo.', 400);
      const bytes = Buffer.from(match[2], 'base64');
      const valid = match[1] === 'jpeg' ? bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) : match[1] === 'png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
      requireThat(valid && bytes.length <= 128 * 1024, 'Use a valid photo up to 128 KB.', 400);
    }
    const previous = { name: user.name, skills: user.skills || '', hasPhoto: Boolean(user.avatar) };
    Object.assign(user, { name, skills: input.skills.trim(), avatar });
    audit(db, user, null, 'Profile updated', user.id, previous, { name, skills: user.skills, hasPhoto: Boolean(avatar) });
    return publicUser(user);
  }
  if (action === 'projects.update') {
    requireThat(user.role === 'SUPER_ADMIN');
    const project = projectFor(db, user, input.projectId);
    const name = textValue(input.name, 'Project name');
    requireThat(!db.projects.some((p) => p.id !== project.id && p.name.toLowerCase() === name.toLowerCase()), 'A project with that name already exists.', 409);
    requireThat(typeof input.description === 'string' && input.description.length <= 2000, 'Specification must be at most 2000 characters.', 400);
    requireThat(/^\d{4}-\d{2}-\d{2}$/.test(input.eta || '') && Number.isFinite(Date.parse(input.eta)) && new Date(input.eta).toISOString().slice(0, 10) === input.eta, 'Enter a valid project ETA.', 400);
    const budget = Number(input.budget);
    requireThat(Number.isFinite(budget) && budget >= 0, 'Budget must be a positive amount or zero.', 400);
    requireThat(/^[A-Z]{3}$/.test(input.currency || ''), 'Use a three-letter currency code.', 400);
    requireThat(PROJECT_STATUSES.includes(input.status), 'Select a valid project status.', 400);
    const changes = { name, clientName: clientNameValue(input.clientName ?? project.clientName), description: input.description.trim(), eta: input.eta, budget, currency: input.currency, status: input.status };
    const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, project[key] ?? (key === 'status' ? 'Planning' : '')]));
    Object.assign(project, changes, { updatedAt: now() });
    if (['Completed', 'Cancelled'].includes(project.status)) {
      for (const member of project.members) stopTimers(db, member.userId, project.id, `Project ${project.status.toLowerCase()}`);
    }
    audit(db, user, project.id, 'Project updated', project.id, previous, changes);
    return project;
  }
  if (action === 'users.create') return publicUser(createUser(db, input, user));
  if (action === 'users.deactivate') {
    requireThat(user.role === 'SUPER_ADMIN' && input.userId !== user.id);
    const target = db.users.find((u) => u.id === input.userId);
    requireThat(target, 'User not found.', 404);
    target.active = false;
    for (const project of db.projects) clearReports(db, user, project, target.id);
    stopTimers(db, target.id, null, 'Account deactivated');
    db.sessions = db.sessions.filter((s) => s.userId !== target.id);
    audit(db, user, null, 'User deactivated', target.id, true, false);
    return {};
  }
  if (action === 'projects.create') {
    requireThat(user.role === 'SUPER_ADMIN');
    const name = textValue(input.name, 'Project name');
    requireThat(!db.projects.some((p) => p.name.toLowerCase() === name.toLowerCase()), 'A project with that name already exists.', 409);
    requireThat(input.eta && Number.isFinite(Date.parse(input.eta)), 'A project ETA is required.', 400);
    const budget = Number(input.budget || 0);
    requireThat(Number.isFinite(budget) && budget >= 0, 'Budget must be a positive amount or zero.', 400);
    requireThat(/^[A-Z]{3}$/.test(input.currency || 'INR'), 'Use a three-letter currency code.', 400);
    const project = { id: id(), name, clientName: clientNameValue(input.clientName), description: String(input.description || '').slice(0, 2000), eta: input.eta, budget, status: 'Planning', currency: input.currency || 'INR', managerId: null, members: [], createdAt: now() };
    db.projects.push(project);
    for (const [name, area] of STANDARD_FOLDERS) {
      const folder = { id: id(), projectId: project.id, parentId: null, name, area, standard: true, readers: [], createdBy: user.id, createdAt: now() };
      db.folders.push(folder);
      audit(db, user, project.id, 'Folder created', folder.id, null, name, area);
    }
    audit(db, user, project.id, 'Project created', project.id, null, { name, clientName: project.clientName, eta: project.eta, budget });
    return project;
  }
  if (action === 'projects.member') {
    requireThat(user.role === 'SUPER_ADMIN');
    const project = projectFor(db, user, input.projectId);
    const target = db.users.find((u) => u.id === input.userId && u.active);
    requireThat(target && (user.role === 'SUPER_ADMIN' || target.role !== 'SUPER_ADMIN'), 'Select an active project member.', 400);
    requireThat(input.eta && Number.isFinite(Date.parse(input.eta)), 'Assignment ETA is required.', 400);
    requireThat(Array.isArray(input.teams), 'Select valid teams.', 400);
    const teams = [...new Set(input.teams)];
    requireThat(canAssignMember(user, project, target, teams));
    const existing = project.members.find((m) => m.userId === target.id);
    if (existing) requireThat(canAssignMember(user, project, target, existing.teams));
    requireThat(teams.every((t) => ['backend', 'frontend', 'qa'].includes(t)), 'Select valid teams.', 400);
    if (target.role !== 'PROJECT_MANAGER') requireThat(teams.length > 0, 'Select at least one team.', 400);
    if (user.role !== 'SUPER_ADMIN') {
      if (['QA_LEAD', 'QA_MEMBER'].includes(target.role)) requireThat(teams.length === 1 && teams[0] === 'qa', 'QA roles belong to the QA team.', 400);
      if (target.role === 'BACKEND_DEVELOPER') requireThat(teams.length === 1 && teams[0] === 'backend', 'Backend developers belong to the backend team.', 400);
      if (target.role === 'FRONTEND_DEVELOPER') requireThat(teams.length === 1 && teams[0] === 'frontend', 'Frontend developers belong to the frontend team.', 400);
      if (target.role === 'TEAM_LEAD') requireThat(!teams.includes('qa'), 'Development leads cannot manage the QA team.', 400);
    }
    const reason = textValue(input.reason, 'Assignment reason', 500);
    const previous = project.members.find((m) => m.userId === target.id) || null;
    const reportsToId = input.reportsToId === undefined ? previous?.reportsToId || null : input.reportsToId || null;
    if (reportsToId) {
      const supervisor = db.users.find((person) => person.id === reportsToId && person.active);
      const higherRoles = { SUPER_ADMIN: [], PROJECT_MANAGER: ['SUPER_ADMIN'], TEAM_LEAD: ['SUPER_ADMIN', 'PROJECT_MANAGER'], QA_LEAD: ['SUPER_ADMIN', 'PROJECT_MANAGER'], BACKEND_DEVELOPER: ['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'], FRONTEND_DEVELOPER: ['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'], QA_MEMBER: ['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'] };
      requireThat(supervisor && higherRoles[target.role].includes(supervisor.role), 'Select an active supervisor with a higher role.', 400);
      requireThat(supervisor.role === 'SUPER_ADMIN' || project.members.some((member) => member.userId === supervisor.id), 'Supervisor must be assigned to this project.', 400);
      requireThat(supervisor.id !== target.id && !reportsUnder(project, supervisor.id, target.id), 'Reporting assignments cannot contain a cycle.', 400);
    }
    if (previous) stopTimers(db, target.id, project.id, 'Project assignment updated');
    if (target.role === 'PROJECT_MANAGER') {
      const oldManager = project.managerId;
      project.members = project.members.filter((m) => m.userId !== oldManager);
      project.managerId = target.id;
      if (oldManager && oldManager !== target.id) {
        clearReports(db, user, project, oldManager);
        db.notifications.push({ id: id(), userId: oldManager, projectId: project.id, message: `Your project manager assignment to ${project.name} has ended.`, reason, changedBy: user.id, createdAt: now() });
        audit(db, user, project.id, 'Project manager replaced', project.id, oldManager, target.id);
      }
    }
    project.members = project.members.filter((m) => m.userId !== target.id);
    const member = { userId: target.id, teams, eta: input.eta, reportsToId };
    project.members.push(member);
    audit(db, user, project.id, 'Project assignment changed', target.id, previous, { ...member, reason }, teams.length === 1 ? teams[0] : null);
    db.notifications.push({ id: id(), userId: target.id, projectId: project.id, message: `Your assignment to ${project.name} was updated.`, reason, changedBy: user.id, createdAt: now() });
    return member;
  }
  if (action === 'projects.removeMember') {
    requireThat(user.role === 'SUPER_ADMIN');
    const project = projectFor(db, user, input.projectId);
    const target = db.users.find((u) => u.id === input.userId);
    requireThat(canAssignMember(user, project, target, project.members.find((m) => m.userId === input.userId)?.teams || []));
    const reason = textValue(input.reason, 'Removal reason', 500);
    const previous = project.members.find((m) => m.userId === input.userId);
    requireThat(previous, 'Member not found.', 404);
    project.members = project.members.filter((m) => m.userId !== input.userId);
    clearReports(db, user, project, input.userId);
    stopTimers(db, input.userId, project.id, 'Project access removed');
    if (project.managerId === input.userId) project.managerId = null;
    audit(db, user, project.id, 'Project assignment removed', input.userId, previous, { reason });
    db.notifications.push({ id: id(), userId: input.userId, projectId: project.id, message: `Your assignment to ${project.name} has ended.`, reason, changedBy: user.id, createdAt: now() });
    return {};
  }
  if (action === 'folders.create') {
    const { folder: parent, project } = folderFor(db, user, input.parentId, 'create');
    const name = folderName(input.name);
    requireThat(!db.folders.some((f) => f.parentId === parent.id && f.name.toLowerCase() === name.toLowerCase()), 'A folder with that name already exists here.', 409);
    const folder = { ...parent, id: id(), parentId: parent.id, name, standard: false, readers: [...parent.readers], createdBy: user.id, createdAt: now() };
    if (parent.area === 'tasks' && !parent.taskId) {
      folder.taskId = textValue(input.taskId, 'Task ID', 80);
      folder.team = input.team;
      folder.assigneeId = input.assigneeId;
      folder.eta = input.eta;
      requireThat(['backend', 'frontend', 'qa'].includes(folder.team) && folder.eta && Number.isFinite(Date.parse(folder.eta)), 'Select a team and task ETA.', 400);
      const assignee = db.users.find((u) => u.id === folder.assigneeId && u.active);
      requireThat(assignee && project.members.some((m) => m.userId === assignee.id && m.teams.includes(folder.team)), 'The assignee must belong to this project and team.', 400);
      requireThat(canAssignMember(user, project, assignee, [folder.team]) && ['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER', 'QA_MEMBER'].includes(assignee.role), 'Only the responsible team lead or QA lead can assign this work.');
      requireThat(!db.folders.some((f) => f.projectId === project.id && f.taskId === folder.taskId), 'A folder for that task ID already exists.', 409);
      db.notifications.push({ id: id(), userId: assignee.id, projectId: project.id, message: `${folder.taskId} and its attachments have been assigned to you.`, changedBy: user.id, createdAt: now() });
    }
    db.folders.push(folder);
    audit(db, user, project.id, 'Folder created', folder.id, null, name, folder.team || folder.area);
    return folder;
  }
  if (action === 'folders.rename') {
    const { folder, project } = folderFor(db, user, input.folderId, 'rename');
    requireThat(!folder.standard, 'Standard project folders cannot be renamed.', 400);
    const name = folderName(input.name);
    requireThat(!db.folders.some((f) => f.id !== folder.id && f.projectId === project.id && f.parentId === folder.parentId && f.name.toLowerCase() === name.toLowerCase()), 'A folder with that name already exists here.', 409);
    const previous = folder.name;
    folder.name = name;
    audit(db, user, project.id, 'Folder renamed', folder.id, previous, name, folder.team || folder.area);
    return folder;
  }
  if (action === 'folders.reassign') {
    const { folder, project } = folderFor(db, user, input.folderId);
    requireThat(folder.taskId, 'Select a task attachment folder.', 400);
    const assignee = db.users.find((u) => u.id === input.assigneeId && u.active);
    requireThat(assignee && ['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER', 'QA_MEMBER'].includes(assignee.role) && project.members.some((m) => m.userId === assignee.id && m.teams.includes(folder.team)), 'Select an active member of this project and team.', 400);
    requireThat(canAssignMember(user, project, assignee, [folder.team]));
    requireThat(input.eta && Number.isFinite(Date.parse(input.eta)), 'An assignment ETA is required.', 400);
    const reason = textValue(input.reason, 'Reassignment reason', 500);
    const previous = { assigneeId: folder.assigneeId, eta: folder.eta };
    for (const child of db.folders.filter((f) => f.projectId === project.id && f.taskId === folder.taskId)) { child.assigneeId = assignee.id; child.eta = input.eta; }
    audit(db, user, project.id, 'Task attachment assignment changed', folder.id, previous, { assigneeId: assignee.id, eta: input.eta, reason }, folder.team);
    for (const userId of new Set([previous.assigneeId, assignee.id])) db.notifications.push({ id: id(), userId, projectId: project.id, message: userId === assignee.id ? `${folder.taskId} and its attachments have been assigned to you.` : `Your assignment to ${folder.taskId} has ended.`, reason, changedBy: user.id, createdAt: now() });
    return folder;
  }
  if (action === 'folders.permissions') {
    const { folder, project } = folderFor(db, user, input.folderId, 'permissions');
    requireThat(Array.isArray(input.readers), 'Select valid project members.', 400);
    const readers = [...new Set(input.readers)];
    requireThat(readers.every((reader) => project.members.some((m) => m.userId === reader)), 'Read access can only be granted to project members.', 400);
    const old = folder.readers;
    folder.readers = readers;
    audit(db, user, project.id, 'Permission changed', folder.id, old, readers);
    return folder;
  }
  if (action.startsWith('documents.')) {
    if (action === 'documents.upload') {
      const { folder, project } = folderFor(db, user, input.folderId, 'upload');
      const name = textValue(input.name, 'File name', 180).replace(/[\\/\x00-\x1f]/g, '_');
      requireThat(input.size > 0 && input.size <= 5 * 1024 * 1024 && typeof input.content === 'string' && Buffer.from(input.content, 'base64').length === input.size, 'Upload a nonempty file up to 5 MB.', 400);
      let document = input.documentId ? db.documents.find((d) => d.id === input.documentId && d.folderId === folder.id) : null;
      if (input.documentId) requireThat(document && document.status !== 'Archived', 'An active document in this folder is required.', 400);
      if (!document) {
        requireThat(!db.documents.some((d) => d.folderId === folder.id && d.name.toLowerCase() === name.toLowerCase() && d.status !== 'Archived'), 'This file already exists. Upload a new version instead.', 409);
        document = { id: id(), projectId: project.id, folderId: folder.id, taskId: folder.taskId || null, name, type: String(input.type || 'Other').slice(0, 80), description: String(input.description || '').slice(0, 2000), status: 'Draft', createdBy: user.id, createdAt: now(), versions: [], comments: [] };
        db.documents.push(document);
      }
      const previous = document.versions.length;
      if (previous) document.versions[previous - 1].status = 'Superseded';
      document.versions.push({ version: previous + 1, name, size: input.size, mime: String(input.mime || 'application/octet-stream').slice(0, 150), content: input.content, uploadedBy: user.id, uploadedAt: now(), status: 'Draft' });
      document.status = 'Draft'; document.updatedBy = user.id; document.updatedAt = now();
      audit(db, user, project.id, previous ? 'File replaced' : 'File uploaded', document.id, previous || null, { name: document.name, version: previous + 1 }, folder.team || folder.area);
      return safeDocument(document);
    }
    const permission = { 'documents.archive': 'archive', 'documents.restore': 'archive', 'documents.status': 'approve', 'documents.move': 'move', 'documents.comment': 'comment' }[action];
    requireThat(permission, 'Unknown action.', 400);
    const { document, folder, project } = documentFor(db, user, input.documentId, permission);
    const previous = { status: document.status, folderId: document.folderId };
    if (action === 'documents.archive') {
      requireThat(document.status !== 'Archived', 'Document is already archived.', 409);
      document.previousStatus = document.status; document.status = 'Archived';
    }
    if (action === 'documents.restore') {
      requireThat(document.status === 'Archived', 'Document is not archived.', 409);
      requireThat(!db.documents.some((d) => d.id !== document.id && d.folderId === document.folderId && d.name.toLowerCase() === document.name.toLowerCase() && d.status !== 'Archived'), 'An active document with this name exists. Move this archived document to another folder before restoring it.', 409);
      document.status = document.previousStatus || 'Draft';
    }
    if (action === 'documents.status') {
      requireThat(['Draft', 'Under Review', 'Approved', 'Rejected'].includes(input.status) && document.status !== 'Archived', 'Select a valid status for an active document.', 400);
      document.status = input.status;
    }
    if (action === 'documents.move') {
      const { folder: destination } = folderFor(db, user, input.folderId, 'upload');
      requireThat(destination.projectId === project.id, 'Documents cannot be moved between projects.', 400);
      requireThat(!db.documents.some((d) => d.id !== document.id && d.folderId === destination.id && d.name.toLowerCase() === document.name.toLowerCase() && d.status !== 'Archived'), 'A document with this name already exists in that folder.', 409);
      document.folderId = destination.id; document.taskId = destination.taskId || null;
    }
    if (action === 'documents.comment') document.comments.push({ id: id(), userId: user.id, name: user.name, text: textValue(input.text, 'Comment', 2000), createdAt: now() });
    document.updatedAt = now(); document.updatedBy = user.id;
    document.versions[document.versions.length - 1].status = document.status;
    const labels = { 'documents.archive': 'File archived', 'documents.restore': 'File restored', 'documents.status': 'Document status changed', 'documents.move': 'File moved', 'documents.comment': 'Comment added' };
    audit(db, user, project.id, labels[action], document.id, previous, action === 'documents.comment' ? { commentId: document.comments.at(-1).id } : { status: document.status, folderId: document.folderId }, folder.team || folder.area);
    return safeDocument(document);
  }
  throw new WorkspaceError('Unknown action.', 400);
}

export function downloadDocument(db, user, documentId, versionNumber) {
  const { document, folder, project } = documentFor(db, user, documentId, 'download');
  const version = document.versions.find((v) => v.version === Number(versionNumber || document.versions.length));
  requireThat(version, 'Version not found.', 404);
  audit(db, user, project.id, 'File downloaded', document.id, null, { version: version.version }, folder.team || folder.area);
  return { ...version, documentName: document.name };
}
