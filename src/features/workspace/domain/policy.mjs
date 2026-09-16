export const ROLES = ['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD', 'BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER', 'QA_MEMBER'];
export const DOCUMENT_STATUSES = ['Draft', 'Under Review', 'Approved', 'Rejected', 'Superseded', 'Archived'];
export const PROJECT_STATUSES = ['Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled'];
export const STANDARD_FOLDERS = [
  ['01_Project_Management', 'management'], ['02_Requirements', 'requirements'],
  ['03_Design_UI_UX', 'design'], ['04_Technical_Documentation', 'technical'],
  ['05_Backend', 'backend'], ['06_Frontend', 'frontend'], ['07_QA_Testing', 'qa'],
  ['08_Task_Attachments', 'tasks'], ['09_Reports', 'reports'],
  ['10_Releases', 'releases'], ['11_Archive', 'archive'],
];

export function membership(user, project) {
  return project?.members.find((entry) => entry.userId === user?.id);
}
export function canViewProject(user, project) {
  return Boolean(user?.active && project && (user.role === 'SUPER_ADMIN' || membership(user, project)));
}
export function managesProject(user, project) {
  return canViewProject(user, project) && (user.role === 'SUPER_ADMIN' || (user.role === 'PROJECT_MANAGER' && project.managerId === user.id));
}
export function reportsUnder(project, resourceId, supervisorId) {
  const visited = new Set([resourceId]);
  let current = project?.members.find((member) => member.userId === resourceId)?.reportsToId;
  while (current && !visited.has(current)) {
    if (current === supervisorId) return true;
    visited.add(current);
    current = project.members.find((member) => member.userId === current)?.reportsToId;
  }
  return false;
}
export function canViewTeamMember(user, project, resourceId) {
  return canViewProject(user, project) && (user.role === 'SUPER_ADMIN' || user.id === resourceId || (['PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'].includes(user.role) && reportsUnder(project, resourceId, user.id)));
}
export function canUseFolder(user, project, folder, action = 'view') {
  if (!canViewProject(user, project) || folder?.projectId !== project.id) return false;
  if (folder.area === 'tasks' && !folder.taskId) return action === 'view' || (action === 'create' && ['SUPER_ADMIN', 'TEAM_LEAD', 'QA_LEAD'].includes(user.role));
  if (managesProject(user, project)) return true;
  const member = membership(user, project);
  const teams = member?.teams || [];
  const isLead = ['TEAM_LEAD', 'QA_LEAD'].includes(user.role);
  const ownTeam = teams.includes(folder.area);
  const grant = folder.readers?.includes(user.id);
  const read = ['view', 'download', 'comment'].includes(action);
  // Task folders are evaluated from the current assignment on every request.
  if (folder.area === 'tasks') {
    const assigned = folder.assigneeId === user.id || (isLead && teams.includes(folder.team) && reportsUnder(project, folder.assigneeId, user.id));
    return folder.taskId ? Boolean(assigned && (read || ['upload', 'create'].includes(action) || isLead)) : action === 'view';
  }
  if (folder.area === 'management' || folder.area === 'reports' || folder.area === 'archive') return Boolean(read && grant);
  if (read) {
    if (grant || ['requirements', 'design', 'technical', 'releases'].includes(folder.area)) return true;
    if (ownTeam) return true;
    // Cross-team evidence access must be explicitly granted; never inherited by role alone.
    return false;
  }
  if (['permissions', 'move'].includes(action)) return false;
  if (isLead && ownTeam) return true;
  if (user.role === 'TEAM_LEAD' && folder.area === 'technical') return true;
  if (['upload', 'create'].includes(action)) {
    if (ownTeam && ['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER', 'QA_MEMBER'].includes(user.role)) return true;
    if (folder.area === 'technical' && ['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role)) return true;
    if (folder.area === 'design' && user.role === 'FRONTEND_DEVELOPER' && teams.includes('frontend')) return true;
  }
  return false;
}
export function canViewAudit(user, project, event) {
  if (!canViewProject(user, project)) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  if (event.userId === user.id) return true;
  return canViewTeamMember(user, project, event.userId);
}
export function canAssignMember(user, project, target, teams) {
  if (!canViewProject(user, project) || !target?.active) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  if (target.role === 'SUPER_ADMIN') return false;
  if (!reportsUnder(project, target.id, user.id)) return false;
  if (managesProject(user, project)) return ['TEAM_LEAD', 'QA_LEAD'].includes(target.role);
  const ownTeams = membership(user, project)?.teams || [];
  if (!teams.length || !teams.every((team) => ownTeams.includes(team))) return false;
  return (user.role === 'TEAM_LEAD' && ['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(target.role)) || (user.role === 'QA_LEAD' && target.role === 'QA_MEMBER');
}
export function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, active: user.active, skills: user.skills || '', avatar: user.avatar || '' };
}

export function projectMemberActivity(events, project) {
  if (!project) return [];
  const assigned = new Set(project.members.map((member) => member.userId));
  return events.filter((event) => event.projectId === project.id && assigned.has(event.userId) && !['ADMIN', 'SUPER_ADMIN'].includes(event.role));
}

export function userDirectory(db, user) {
  const admin = user.role === 'SUPER_ADMIN';
  if (!admin && !['PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'].includes(user.role)) return [];
  const assignments = new Map();
  for (const project of db.projects) {
    if (!canViewProject(user, project)) continue;
    for (const member of project.members) {
      if (!canViewTeamMember(user, project, member.userId)) continue;
      const teams = member.teams;
      const rows = assignments.get(member.userId) || [];
      const supervisor = db.users.find((target) => target.id === member.reportsToId);
      rows.push({ projectId: project.id, projectName: project.name, teams, eta: member.eta, reportsToId: member.reportsToId || null, reportsToName: supervisor?.name || null });
      assignments.set(member.userId, rows);
    }
  }
  return db.users.filter((target) => admin || assignments.has(target.id)).map((target) => ({ ...publicUser(target), assignments: assignments.get(target.id) || [] }));
}
