import { mkdir, readFile, writeFile, rename, rm, rmdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { ROLES, STANDARD_FOLDERS, DOCUMENT_STATUSES, canViewProject, managesProject, canUseFolder, canViewAudit, canAssignMember, membership, publicUser } from '../../features/workspace/domain/policy.mjs';

export class WorkspaceError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function requireThat(condition, message = 'You do not have permission to perform this action.', status = 403) {
  if (!condition) throw new WorkspaceError(message, status);
}
const id = () => randomUUID();
const now = () => new Date().toISOString();
const emptyStore = () => ({ version: 1, users: [], sessions: [], projects: [], folders: [], documents: [], audit: [], notifications: [], loginAttempts: [] });
export function dataDirectory() { return path.resolve(process.env.MYTASK_DATA_DIR || path.join(process.cwd(), '.mytask-data')); }
export async function readStore() {
  try { return JSON.parse(await readFile(path.join(dataDirectory(), 'workspace.json'), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return emptyStore(); throw error; }
}
// A filesystem lock also serializes mutations across Next.js workers on this machine.
export async function transaction(work) {
  const directory = dataDirectory();
  await mkdir(directory, { recursive: true });
  const lock = path.join(directory, 'write.lock');
  let acquired = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { await mkdir(lock); acquired = true; break; }
    catch (error) { if (error.code !== 'EEXIST') throw error; await new Promise((resolve) => setTimeout(resolve, 40)); }
  }
  requireThat(acquired, 'Storage is busy. Please try again.', 503);
  const temporary = path.join(directory, `workspace-${id()}.tmp`);
  try {
    const db = await readStore();
    const result = await work(db);
    const content = JSON.stringify(db);
    requireThat(Buffer.byteLength(content) <= 100 * 1024 * 1024, 'Local storage has reached its 100 MB limit.', 413);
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
export function audit(db, user, projectId, action, resource, oldValue = null, newValue = null, team = null) {
  db.audit.push({ id: id(), userId: user.id, userName: user.name, role: user.role, projectId, resource, action, oldValue, newValue, team, timestamp: now() });
}
export function createUser(db, input, actor = null) {
  if (actor) requireThat(actor.role === 'SUPER_ADMIN');
  else requireThat(db.users.length === 0, 'Workspace setup is already complete.', 409);
  const name = textValue(input.name, 'Name');
  const email = textValue(input.email, 'Email', 254).toLowerCase();
  requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email address.', 400);
  requireThat(!db.users.some((u) => u.email === email), 'An account with that email already exists.', 409);
  requireThat(typeof input.password === 'string' && input.password.length >= 12 && input.password.length <= 128, 'Password must contain 12–128 characters.', 400);
  const role = actor ? input.role : 'SUPER_ADMIN';
  requireThat(ROLES.includes(role), 'Select a valid role.', 400);
  const salt = randomBytes(16).toString('hex');
  const user = { id: id(), name, email, role, active: true, salt, passwordHash: scryptSync(input.password, salt, 64).toString('hex'), createdAt: now() };
  db.users.push(user);
  audit(db, actor || user, null, 'User created', user.id, null, publicUser(user));
  return user;
}
const tokenHash = (token) => createHash('sha256').update(token || '').digest('hex');
export function sessionUser(db, token) {
  const session = db.sessions.find((s) => s.hash === tokenHash(token) && s.expiresAt > Date.now());
  const user = db.users.find((u) => u.id === session?.userId && u.active);
  requireThat(user, 'Please sign in to continue.', 401);
  return user;
}
export function login(db, email, password) {
  const normalized = String(email || '').trim().toLowerCase().slice(0, 254);
  db.loginAttempts = (db.loginAttempts || []).filter((a) => a.at > Date.now() - 15 * 60 * 1000);
  if (db.loginAttempts.filter((a) => a.email === normalized).length >= 8) return { error: 'Too many attempts. Try again in 15 minutes.', status: 429 };
  const user = db.users.find((u) => u.email === normalized && u.active);
  const candidate = scryptSync(String(password || '').slice(0, 128), user?.salt || 'missing-account', 64);
  if (!user || !timingSafeEqual(candidate, Buffer.from(user.passwordHash, 'hex'))) {
    db.loginAttempts.push({ email: normalized, at: Date.now() });
    return { error: 'Email or password is incorrect.', status: 401 };
  }
  db.loginAttempts = db.loginAttempts.filter((a) => a.email !== normalized);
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
  const peers = new Set(projects.flatMap((p) => p.members.map((m) => m.userId)));
  const candidateRoles = { PROJECT_MANAGER: ['TEAM_LEAD', 'QA_LEAD'], TEAM_LEAD: ['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'], QA_LEAD: ['QA_MEMBER'] }[user.role] || [];
  return {
    user: publicUser(user), roles: ROLES, statuses: DOCUMENT_STATUSES,
    users: db.users.filter((u) => user.role === 'SUPER_ADMIN' || peers.has(u.id) || u.id === user.id || candidateRoles.includes(u.role)).map((u) => user.role === 'SUPER_ADMIN' || peers.has(u.id) || u.id === user.id ? publicUser(u) : { id: u.id, name: u.name, role: u.role, active: u.active }),
    projects: projects.map((p) => ({ ...p, members: managesProject(user, p) ? p.members : p.members.filter((m) => m.userId === user.id || canAssignMember(user, p, db.users.find((u) => u.id === m.userId), m.teams)), budget: ['SUPER_ADMIN', 'PROJECT_MANAGER'].includes(user.role) ? p.budget : undefined, canManage: managesProject(user, p), canAssign: managesProject(user, p) || ['TEAM_LEAD', 'QA_LEAD'].includes(user.role) })),
    folders: folders.map((f) => ({ ...f, permissions: Object.fromEntries(['view', 'download', 'upload', 'create', 'rename', 'move', 'approve', 'archive', 'permissions', 'comment'].map((action) => [action, canUseFolder(user, projects.find((p) => p.id === f.projectId), f, action)])) })),
    documents: db.documents.filter((d) => folderIds.has(d.folderId)).map(safeDocument),
    audit: db.audit.filter((e) => user.role === 'SUPER_ADMIN' || (e.projectId && canViewAudit(user, projects.find((p) => p.id === e.projectId), e))).slice(-300).reverse(),
    notifications: db.notifications.filter((n) => n.userId === user.id).slice(-30).reverse(),
  };
}

export function applyAction(db, user, action, input) {
  if (action === 'users.create') return publicUser(createUser(db, input, user));
  if (action === 'users.deactivate') {
    requireThat(user.role === 'SUPER_ADMIN' && input.userId !== user.id);
    const target = db.users.find((u) => u.id === input.userId);
    requireThat(target, 'User not found.', 404);
    target.active = false;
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
    const project = { id: id(), name, description: String(input.description || '').slice(0, 2000), eta: input.eta, budget, currency: input.currency || 'INR', managerId: null, members: [], createdAt: now() };
    db.projects.push(project);
    for (const [name, area] of STANDARD_FOLDERS) {
      const folder = { id: id(), projectId: project.id, parentId: null, name, area, standard: true, readers: [], createdBy: user.id, createdAt: now() };
      db.folders.push(folder);
      audit(db, user, project.id, 'Folder created', folder.id, null, name, area);
    }
    audit(db, user, project.id, 'Project created', project.id, null, { name, eta: project.eta, budget });
    return project;
  }
  if (action === 'projects.member') {
    const project = projectFor(db, user, input.projectId);
    const target = db.users.find((u) => u.id === input.userId && u.active);
    requireThat(target && target.role !== 'SUPER_ADMIN', 'Select an active project member.', 400);
    requireThat(input.eta && Number.isFinite(Date.parse(input.eta)), 'Assignment ETA is required.', 400);
    requireThat(Array.isArray(input.teams), 'Select valid teams.', 400);
    const teams = [...new Set(input.teams)];
    requireThat(canAssignMember(user, project, target, teams));
    const existing = project.members.find((m) => m.userId === target.id);
    if (existing) requireThat(canAssignMember(user, project, target, existing.teams));
    requireThat(teams.every((t) => ['backend', 'frontend', 'qa'].includes(t)), 'Select valid teams.', 400);
    if (target.role !== 'PROJECT_MANAGER') requireThat(teams.length > 0, 'Select at least one team.', 400);
    if (['QA_LEAD', 'QA_MEMBER'].includes(target.role)) requireThat(teams.length === 1 && teams[0] === 'qa', 'QA roles belong to the QA team.', 400);
    if (target.role === 'BACKEND_DEVELOPER') requireThat(teams.length === 1 && teams[0] === 'backend', 'Backend developers belong to the backend team.', 400);
    if (target.role === 'FRONTEND_DEVELOPER') requireThat(teams.length === 1 && teams[0] === 'frontend', 'Frontend developers belong to the frontend team.', 400);
    if (target.role === 'TEAM_LEAD') requireThat(!teams.includes('qa'), 'Development leads cannot manage the QA team.', 400);
    const reason = textValue(input.reason, 'Assignment reason', 500);
    const previous = project.members.find((m) => m.userId === target.id) || null;
    if (target.role === 'PROJECT_MANAGER') {
      const oldManager = project.managerId;
      project.members = project.members.filter((m) => m.userId !== oldManager);
      project.managerId = target.id;
      if (oldManager && oldManager !== target.id) {
        db.notifications.push({ id: id(), userId: oldManager, projectId: project.id, message: `Your project manager assignment to ${project.name} has ended.`, reason, changedBy: user.id, createdAt: now() });
        audit(db, user, project.id, 'Project manager replaced', project.id, oldManager, target.id);
      }
    }
    project.members = project.members.filter((m) => m.userId !== target.id);
    const member = { userId: target.id, teams, eta: input.eta };
    project.members.push(member);
    audit(db, user, project.id, 'Project assignment changed', target.id, previous, { ...member, reason }, teams.length === 1 ? teams[0] : null);
    db.notifications.push({ id: id(), userId: target.id, projectId: project.id, message: `Your assignment to ${project.name} was updated.`, reason, changedBy: user.id, createdAt: now() });
    return member;
  }
  if (action === 'projects.removeMember') {
    const project = projectFor(db, user, input.projectId);
    const target = db.users.find((u) => u.id === input.userId);
    requireThat(canAssignMember(user, project, target, project.members.find((m) => m.userId === input.userId)?.teams || []));
    const reason = textValue(input.reason, 'Removal reason', 500);
    const previous = project.members.find((m) => m.userId === input.userId);
    requireThat(previous, 'Member not found.', 404);
    project.members = project.members.filter((m) => m.userId !== input.userId);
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
