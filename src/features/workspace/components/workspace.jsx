'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/feedback/toast-provider';
import Select from '@/components/forms/select';
import ProfileForm from '@/components/forms/profile-form';
import UserDirectory from './user-directory';
import TeamManagement from './team-management';
import ProjectMembership from './project-membership';
import MemberAssignmentForm from './member-assignment-form';
import TimeTracking from './time-tracking';
import UserIdentity from '@/components/user-identity';
import { projectMemberActivity } from '@/features/workspace/domain/policy.mjs';
import { TASK_PRIORITIES, compareTaskPriority } from '@/features/workspace/domain/tasks.mjs';

const successMessages = {
  'time.start': 'Work timer started.',
  'time.stop': 'Work timer stopped.',
  'users.profile': 'Profile updated successfully.',
  'projects.update': 'Project updated successfully.',
  'users.create': 'User created successfully.',
  'users.resetPassword': 'Password reset successfully. Share the new password with the user.',
  'users.deactivate': 'User deactivated successfully.',
  'projects.create': 'Project created successfully.',
  'projects.member': 'Project assignment saved successfully.',
  'projects.removeMember': 'Project access removed successfully.',
  'folders.create': 'Folder created successfully.',
  'folders.rename': 'Folder renamed successfully.',
  'folders.reassign': 'Task reassigned successfully.',
  'folders.permissions': 'Folder access updated successfully.',
  'documents.archive': 'Document archived successfully.',
  'documents.restore': 'Document restored successfully.',
  'documents.status': 'Document status updated successfully.',
  'documents.move': 'Document moved successfully.',
  'documents.comment': 'Comment posted successfully.',
  'tasks.create': 'Task created successfully.',
  'tasks.status': 'Task status updated.',
  'tasks.priority': 'Task priority updated.',
};

const primary = 'rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-200 disabled:opacity-50';
const secondary = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-50';
const roleLabel = (role) => role?.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const roleBadgeStyles = {
  SUPER_ADMIN: 'border-purple-200 bg-purple-50 text-purple-700',
  PROJECT_MANAGER: 'border-blue-200 bg-blue-50 text-blue-700',
  TEAM_LEAD: 'border-amber-200 bg-amber-50 text-amber-800',
  QA_LEAD: 'border-rose-200 bg-rose-50 text-rose-700',
  BACKEND_DEVELOPER: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  FRONTEND_DEVELOPER: 'border-cyan-200 bg-cyan-50 text-cyan-800',
  QA_MEMBER: 'border-orange-200 bg-orange-50 text-orange-800',
};
function RoleBadge({ role }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${roleBadgeStyles[role] || 'border-slate-200 bg-slate-50 text-slate-700'}`}>{roleLabel(role) || 'Unknown role'}</span>;
}
const formatDate = (date) => date ? new Date(date).toLocaleString() : '—';
const fieldData = (event) => Object.fromEntries(new FormData(event.currentTarget));
function Field({ label, children }) { return <label className="block text-sm font-semibold text-slate-700"><span className="mb-2 block">{label}</span>{children}</label>; }
function Empty({ title, children }) { return <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center"><h3 className="font-bold text-slate-800">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{children}</p></div>; }
function FolderIcon() { return <svg className="h-5 w-5 shrink-0 text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path strokeLinejoin="round" d="M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" /></svg>; }
const taskStatuses = ['New Task', 'In progress', 'Cancel', 'Completed'];
function TaskBoard({ tasks, onCreate, onMove, onPriorityChange, onReorder, onEdit, onComment, onOpenTask, busy }) {
  const [dragged, setDragged] = useState(null);
  return (
    <section aria-label="Project task board" className="grid gap-4 xl:grid-cols-4">
      {taskStatuses.map((status) => {
        const statusTasks = tasks.filter((task) => task.status === status).sort(compareTaskPriority);
        return (
          <div key={status} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (dragged) onMove(dragged, status); setDragged(null); }} className="min-h-[280px] rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-extrabold text-slate-700">{status}</h3><button type="button" onClick={onCreate} aria-label={`Create task in ${status}`} className="grid h-8 w-8 place-items-center rounded-lg bg-white text-xl font-semibold text-indigo-600 shadow-sm ring-1 ring-slate-200 hover:bg-indigo-50">+</button></div>
            <div className="space-y-3">{statusTasks.map((task) => <article key={task.id} onClick={() => onOpenTask(task)} draggable onDragStart={() => setDragged(task.id)} className="min-h-[112px] cursor-grab rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:cursor-grabbing"><div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs"><select aria-label={`Priority for ${task.title}`} value={task.priority || 'Medium'} disabled={busy} onChange={(event) => onPriorityChange(task.id, event.target.value)} className={`rounded-full px-2 py-1 font-semibold ${task.priority === 'Urgent' ? 'bg-rose-100 text-rose-700' : task.priority === 'High' ? 'bg-amber-100 text-amber-800' : task.priority === 'Low' ? 'bg-slate-100 text-slate-600' : 'bg-indigo-50 text-indigo-700'}`}>{TASK_PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority}</option>)}</select><span className="text-slate-500">ETA: {task.eta ? <time dateTime={task.eta}>{task.eta}</time> : 'Not set'}</span></div><h4 className="font-bold text-slate-800">{task.title}</h4>{task.description && <p className="mt-2 line-clamp-3 text-sm leading-5 text-slate-500">{task.description}</p>}<p className="mt-3 text-[11px] font-semibold text-slate-400">Created by {task.creatorName}{task.assigneeName ? ` · Assigned to ${task.assigneeName}` : ""}</p><div className="mt-3 flex gap-2"><button type="button" className={secondary} onClick={(event) => { event.stopPropagation(); onEdit(task); }}>Edit</button><button type="button" className={secondary} onClick={(event) => { event.stopPropagation(); onComment(task); }}>Comments ({task.comments?.length || 0})</button></div></article>)}</div>
            {!statusTasks.length && <p className="py-8 text-center text-xs text-slate-400">No tasks yet</p>}
          </div>
        );
      })}
    </section>
  );
}

function InitialPasswordField({ label = 'Initial password (12–128 characters)' }) {
  const [visible, setVisible] = useState(false);
  return <div>
    <label htmlFor="initial-password" className="mb-2 block text-sm font-semibold text-slate-700">{label}</label>
    <div className="password-input-wrap relative">
      <input id="initial-password" type={visible ? 'text' : 'password'} name="password" autoComplete="new-password" minLength={12} maxLength={128} className="field password-input font-semibold" required />
      <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} title={visible ? 'Hide password' : 'Show password'} aria-controls="initial-password" onClick={() => setVisible((current) => !current)} className="password-visibility-toggle rounded-lg text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 absolute right-1 top-1/2 -translate-y-1/4 p-1">
        <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {visible ? <><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.8 10.8 0 0 1 12 5c7 0 10 7 10 7a17.7 17.7 0 0 1-3.1 4.3M6.2 6.2C3.4 8.1 2 12 2 12s3 7 10 7a10.9 10.9 0 0 0 5.8-1.8" /></> : <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>}
        </svg>
      </button>
    </div>
  </div>;
}

function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} onCancel={(event) => { event.preventDefault(); onClose(); }} className="m-auto max-h-[90vh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl p-0 shadow-2xl backdrop:bg-slate-950/40" aria-labelledby="dialog-title"><div className="flex items-center justify-between border-b border-slate-100 p-5"><h2 id="dialog-title" className="text-lg font-bold">{title}</h2><button onClick={onClose} className="icon-button" aria-label="Close dialog">×</button></div><div className="p-5">{children}</div></dialog>;
}

export default function Workspace() {
  const router = useRouter();
  const showToast = useToast();
  const [data, setData] = useState(null);
  const [projectId, setProjectId] = useState('');
  const [folderId, setFolderId] = useState('');
  const [tab, setTab] = useState('Documents');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('Active');
  const [type, setType] = useState('');
  const [uploader, setUploader] = useState('');
  const [date, setDate] = useState('');
  const [version, setVersion] = useState('');
  const [modal, setModal] = useState(null);
  const [detailId, setDetailId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  const refresh = useCallback(async () => {
    const response = await fetch('/api/workspace/snapshot', { cache: 'no-store' });
    if (response.status === 401) { router.replace('/'); return; }
    const body = await response.json();
    if (!response.ok) throw new Error(body.error);
    setData(body);
    setProjectId((current) => body.projects.some((p) => p.id === current) ? current : body.projects[0]?.id || '');
  }, [router]);
  useEffect(() => {
    const reload = () => refresh().catch((error) => setError(error.message));
    reload(); const interval = setInterval(reload, 15000); window.addEventListener('focus', reload);
    return () => { clearInterval(interval); window.removeEventListener('focus', reload); };
  }, [refresh]);
  useEffect(() => { setFolderId(''); setDetailId(''); setQuery(''); }, [projectId]);
  useEffect(() => { if (data && folderId && !data.folders.some((f) => f.id === folderId)) { setFolderId(''); setDetailId(''); } }, [data, folderId]);

  async function mutate(action, values, upload = false) {
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/workspace/${upload ? 'upload' : 'action'}`, { method: 'POST', ...(upload ? { body: values } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...values }) }) });
      const body = await response.json();
      if (response.status === 401) { router.replace('/'); return; }
      if (!response.ok) throw new Error(body.error || 'Unable to save changes.');
      setModal(null);
      showToast(upload ? (values.get('documentId') ? 'New document version uploaded successfully.' : 'Document uploaded successfully.') : successMessages[action] || 'Changes saved successfully.');
      await refresh();
      if (action === 'projects.create') setProjectId(body.id);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  function submit(action, extra = {}) { return (event) => { event.preventDefault(); return mutate(action, { ...fieldData(event), ...extra }); }; }
  async function signOut() {
    try { const response = await fetch('/api/workspace/logout', { method: 'POST' }); if (!response.ok) throw new Error('Unable to sign out.'); showToast('Signed out successfully.'); router.replace('/'); router.refresh(); }
    catch (error) { setError(error.message); }
  }
  if (!data) return <main className="grid min-h-screen place-items-center p-8"><p role="status">{error || 'Loading your workspace…'}</p></main>;
  const { user } = data;
  const admin = user.role === 'SUPER_ADMIN';
  const showDocumentFilters = !['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role);
  const project = data.projects.find((p) => p.id === projectId);
  const memberActivity = projectMemberActivity(data.audit, project);
  const folders = data.folders.filter((f) => f.projectId === projectId);
  const folder = folders.find((f) => f.id === folderId);
  const documents = data.documents.filter((d) => d.projectId === projectId);
  const detail = documents.find((d) => d.id === detailId);
  const detailFolder = detail && folders.find((f) => f.id === detail.folderId);
  const developerDocuments = documents.filter((d) => (!folder || d.folderId === folder.id) && d.status !== 'Archived');
  const filteredDocuments = documents.filter((d) => (!folder || d.folderId === folder.id) && (status === 'All' || (status === 'Active' ? d.status !== 'Archived' : d.status === status)) && (!type || d.type === type) && (!uploader || d.versions.some((v) => v.uploadedBy === uploader)) && (!date || d.versions.some((v) => v.uploadedAt.slice(0, 10) === date)) && (!version || d.versions.some((v) => v.version === Number(version))) && `${d.name} ${d.taskId || ''} ${d.description} ${folders.find((f) => f.id === d.folderId)?.name}`.toLowerCase().includes(query.toLowerCase()));
  const visibleDocuments = showDocumentFilters ? filteredDocuments : developerDocuments;
  const nameOf = (id) => data.users.find((u) => u.id === id)?.name || 'Former member';
  const open = (type, item = {}) => { setError(''); setModal({ type, ...item }); };
  const canUseTaskBoard = ['PROJECT_MANAGER', 'TEAM_LEAD', 'BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER'].includes(user.role);
  const projectTabs = ['Documents', ...(canUseTaskBoard ? ['Tasks'] : []), ...(project?.canAssign ? ['Members'] : []), 'Activity'];
  const tabs = [...projectTabs, 'Time tracking', ...(admin ? ['Team management'] : []), 'Notifications', ...(['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'].includes(user.role) ? ['Users'] : [])];
  const sidebarTabs = admin ? ['Projects', 'Team management', 'Users', 'Time tracking', 'Notifications'] : tabs;
  const actualTab = tabs.includes(tab) ? tab : 'Documents';
  const trail = [];
  let ancestor = folder;
  while (ancestor && trail.length < 30) { trail.unshift(ancestor); ancestor = folders.find((f) => f.id === ancestor.parentId); }

  return <div className="min-h-screen lg:flex">
    {mobileNav && <button aria-label="Close navigation" onClick={() => setMobileNav(false)} className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white p-5 lg:sticky lg:top-0 lg:h-screen ${mobileNav ? '' : 'hidden lg:flex'}`}>
      <a href="/dashboard" className="flex items-center gap-3 text-xl font-extrabold"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-indigo-600 text-white">✓</span>MyTask</a>
      <p className="mt-9 text-[11px] font-extrabold uppercase tracking-[.15em] text-slate-400">Organization / Projects</p>
      <label className="mt-3 block text-xs font-bold text-slate-500">Current project<Select searchable searchPlaceholder="Search project or client…" aria-label="Current project" className="field mt-2" value={projectId} onChange={(e) => { setProjectId(e.target.value); if (admin && tab !== 'Team management') setTab('Documents'); setMobileNav(false); }}><option value="" disabled>Select a project</option>{data.projects.map((p) => <option key={p.id} value={p.id} data-search={`${p.name} ${p.clientName || ''}`} data-subtitle={p.clientName ? `Client: ${p.clientName}` : undefined}>{p.name}</option>)}</Select></label>
      {admin && <button className={`${secondary} mt-3`} onClick={() => open('project')}>+ Create project</button>}
      <nav className="mt-7 space-y-1" aria-label="Workspace">{sidebarTabs.map((name) => <button key={name} className={`nav-item w-full ${(name === 'Projects' ? projectTabs.includes(actualTab) : actualTab === name) ? 'nav-item-active' : ''}`} onClick={() => { setTab(name === 'Projects' ? 'Documents' : name); setDetailId(''); setMobileNav(false); }}>{name}{name === 'Notifications' && data.notifications.length > 0 && <span className="ml-auto rounded bg-indigo-100 px-2 text-xs">{data.notifications.length}</span>}</button>)}</nav>
      <div className="mt-auto border-t border-slate-100 pt-5"><UserIdentity user={user} /><button onClick={signOut} className={`${secondary} mt-4 w-full`}>Sign out</button></div>
    </aside>
    <main className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 sm:px-8"><div className="flex items-center gap-3"><button onClick={() => setMobileNav(true)} className="icon-button lg:hidden" aria-label="Open navigation">☰</button><div><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Project workspace</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight">{admin && projectTabs.includes(actualTab) ? 'Projects' : actualTab === 'Documents' ? 'Project documents' : actualTab}</h1></div></div><button className="rounded-xl p-1 text-left hover:bg-slate-50" onClick={() => open('profile')} aria-label="Edit your profile"><UserIdentity user={user} /></button></header>
      <div className="mx-auto max-w-7xl space-y-6 p-5 sm:p-8">
        {error && !modal && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
        {['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER', 'QA_MEMBER'].includes(user.role) && actualTab !== 'Time tracking' && <TimeTracking data={data} project={project} busy={busy} onAction={mutate} compact />}
        {actualTab === 'Team management' && admin ? <TeamManagement data={data} project={project} onProject={setProjectId} onAssign={(assignment) => open('member', { userId: assignment?.userId, assignment })} onRemove={(member) => open('removeMember', { member })} /> : actualTab === 'Time tracking' ? <TimeTracking data={data} project={project} busy={busy} onAction={mutate} /> : actualTab === 'Users' ? <UserDirectory users={data.directoryUsers || []} currentUser={user} project={project} RoleBadge={RoleBadge} onAdd={() => open('user')} onAssign={(member) => open('member', { userId: member.id })} onDeactivate={(target) => open('deactivate', { user: target })} onResetPassword={(target) => open('resetPassword', { user: target })} /> : actualTab === 'Notifications' ? <div className="space-y-3">{data.notifications.length ? data.notifications.map((n) => <article key={n.id} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="font-semibold">{n.message}</p><p className="mt-2 text-sm text-slate-500">{n.reason}</p><p className="mt-2 text-xs text-slate-400">{formatDate(n.createdAt)}</p></article>) : <Empty title="You're up to date">Assignment changes will appear here.</Empty>}</div> : !project ? <Empty title="Your workspace is ready">{admin ? 'Create your first project to generate its standard folder structure. Add user accounts from Users, then assign a project manager.' : 'No projects have been assigned to you yet. Contact your project manager or administrator.'}</Empty> : <>
          <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-5"><div><div className="flex flex-wrap items-center gap-3"><h2 className="text-lg font-bold">{project.name}</h2><span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">{project.status || 'Planning'}</span>{admin && <button className={secondary} onClick={() => open('editProject')}>Edit project</button>}</div><p className="mt-2 text-xs font-semibold text-indigo-600">{project.clientName ? `Client: ${project.clientName}` : ''}</p><p className="mt-1 text-sm text-slate-500">{project.description || 'Project files, evidence, and collaboration in one place.'}</p></div><div className="flex gap-6 text-sm"><div><p className="text-xs text-slate-400">Project ETA</p><p className="mt-1 font-semibold">{project.eta}</p></div>{project.budget !== undefined && <div><p className="text-xs text-slate-400">Budget</p><p className="mt-1 font-semibold">{project.currency} {Number(project.budget).toLocaleString()}</p></div>}<div><p className="text-xs text-slate-400">Visible files</p><p className="mt-1 font-semibold">{documents.length}</p></div></div></section>
          {admin && <div role="tablist" aria-label="Project sections" className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5">
            {projectTabs.map((name, index) => <button key={name} id={`project-tab-${name}`} role="tab" type="button" aria-selected={actualTab === name} aria-controls="project-tab-panel" tabIndex={actualTab === name ? 0 : -1} onClick={() => { setTab(name); setDetailId(''); }} onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? projectTabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + projectTabs.length) % projectTabs.length;
              setTab(projectTabs[next]); setDetailId('');
              document.getElementById(`project-tab-${projectTabs[next]}`)?.focus();
            }} className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${actualTab === name ? 'bg-indigo-50 text-indigo-700 shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
              {name}{name !== 'Activity' && <span className={`rounded-md px-1.5 py-0.5 text-[11px] ${actualTab === name ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'}`}>{name === 'Documents' ? documents.length : project.members.length}</span>}
            </button>)}
          </div>}
          <div id={admin ? 'project-tab-panel' : undefined} role={admin ? 'tabpanel' : undefined} aria-labelledby={admin ? `project-tab-${actualTab}` : undefined} tabIndex={admin ? 0 : undefined} className="space-y-6">
          {actualTab === 'Members' && <ProjectMembership project={project} users={data.users} admin={admin} onAssign={() => open('member')} onEdit={(assignment) => open('member', { userId: assignment.userId, assignment })} onRemove={(member) => open('removeMember', { member })} />}
          {actualTab === 'Tasks' && canUseTaskBoard && <TaskBoard onOpenTask={(task) => router.push(`/dashboard/tasks/${task.id}`)} onEdit={(task) => open('editTask', { task })} onComment={(task) => open('taskComments', { task })} busy={busy} onPriorityChange={(taskId, priority) => mutate('tasks.priority', { taskId, priority })} onReorder={(draggedId, targetId, columnTasks) => { const ids = columnTasks.map((task) => task.id); const from = ids.indexOf(draggedId); const to = ids.indexOf(targetId); ids.splice(from, 1); ids.splice(to, 0, draggedId); mutate('tasks.reorder', { taskIds: ids }); }} tasks={(data.tasks || []).filter((task) => task.projectId === project.id)} onCreate={() => open('task')} onMove={(taskId, status) => mutate('tasks.status', { taskId, status })} />}
          {actualTab === 'Activity' && <div className="space-y-3">{memberActivity.map((a) => <article key={a.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="text-sm font-bold">{a.action}</h3><time className="text-xs text-slate-400">{formatDate(a.timestamp)}</time></div><p className="mt-1 text-xs text-slate-500"><UserIdentity user={data.users.find((u) => u.id === a.userId) || { name: a.userName, role: a.role }} /> · {a.resource}</p><details className="mt-3 text-xs text-slate-500"><summary className="cursor-pointer">View changes</summary><pre className="mt-2 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3">{JSON.stringify({ before: a.oldValue, after: a.newValue }, null, 2)}</pre></details></article>)}{!memberActivity.length && <Empty title="No team activity yet">Activity from assigned project members will appear here.</Empty>}</div>}
          {actualTab === 'Documents' && <>
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-2 text-sm"><button onClick={() => { setFolderId(''); setDetailId(''); }} className="font-bold text-indigo-600">All folders</button>{trail.map((f) => <span key={f.id} className="flex items-center gap-2"><span className="text-slate-300">/</span><button onClick={() => { setFolderId(f.id); setDetailId(''); }} className="break-all text-slate-600">{f.name}</button></span>)}</div><div className="flex flex-wrap gap-2">{folder?.taskId && (admin || ['TEAM_LEAD', 'QA_LEAD'].includes(user.role)) && <button className={secondary} onClick={() => open('reassign')}>Reassign task</button>}{folder?.permissions.create && <button className={secondary} onClick={() => open('folder')}>New folder</button>}{folder && !folder.standard && folder.permissions.rename && <button className={secondary} onClick={() => open('rename')}>Rename</button>}{folder?.permissions.permissions && <button className={secondary} onClick={() => open('permissions')}>Read access</button>}{folder?.permissions.upload && <button className={primary} onClick={() => open('upload')}>Upload file</button>}</div></div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{folders.filter((f) => f.parentId === (folder?.id || null)).map((f) => <button key={f.id} onClick={() => { setFolderId(f.id); setDetailId(''); }} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/30"><FolderIcon /><span className="min-w-0"><span className="block break-words text-sm font-bold">{f.name}</span><span className="mt-1 block text-xs text-slate-400">{f.taskId || (f.permissions.upload ? 'Read & upload' : 'Read only')}</span></span></button>)}</div>
            {showDocumentFilters && <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 xl:grid-cols-6"><Field label="Search"><input className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="File, folder, task ID…" /></Field><Field label="Status"><Select aria-label="Status" className="field" value={status} onChange={(e) => setStatus(e.target.value)}>{['Active', 'All', ...data.statuses].map((s) => <option key={s}>{s}</option>)}</Select></Field><Field label="Document type"><Select aria-label="Document type" className="field" value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{[...new Set(documents.map((d) => d.type))].map((t) => <option key={t}>{t}</option>)}</Select></Field><Field label="Uploaded by"><Select aria-label="Uploaded by" className="field" value={uploader} onChange={(e) => setUploader(e.target.value)}><option value="">Anyone</option>{data.users.map((u) => <option key={u.id} value={u.id} data-person-name={u.name} data-avatar={u.avatar}>{u.name}</option>)}</Select></Field><Field label="Upload date"><input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></Field><Field label="Version"><input type="number" min="1" className="field" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="Any version" /></Field></div>}
            <div className="flex justify-between text-sm text-slate-500"><span>{visibleDocuments.length} documents</span>{showDocumentFilters && <button className="font-semibold text-indigo-600" onClick={() => { setQuery(''); setStatus('Active'); setType(''); setUploader(''); setDate(''); setVersion(''); }}>Clear filters</button>}</div>
            {visibleDocuments.length ? <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500"><tr>{['Document', 'Status', 'Version', 'Updated', ''].map((h, i) => <th key={i} className="px-5 py-3">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{visibleDocuments.map((d) => <tr key={d.id}><td className="px-5 py-4"><button className="break-all text-left font-bold text-indigo-700" onClick={() => setDetailId(d.id)}>{d.name}</button><p className="mt-1 text-xs text-slate-400">{d.type} · {folders.find((f) => f.id === d.folderId)?.name}</p></td><td className="px-5 py-4"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${d.status === 'Approved' ? 'bg-emerald-50 text-emerald-700' : d.status === 'Archived' ? 'bg-slate-100 text-slate-500' : 'bg-indigo-50 text-indigo-700'}`}>{d.status}</span></td><td className="px-5 py-4">v{d.versions.length}</td><td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{formatDate(d.updatedAt)}</td><td className="px-5 py-4"><button className={secondary} onClick={() => setDetailId(d.id)}>Details</button></td></tr>)}</tbody></table></div> : <Empty title="No documents here yet">{folder?.permissions.upload ? (showDocumentFilters ? 'Upload the first document, or change your filters to find an existing file.' : 'Upload the first document to this folder.') : 'Choose a folder to view its documents. Only files within your authorized scope appear here.'}</Empty>}
            {detail && <section className="rounded-2xl border border-indigo-200 bg-white p-5"><div className="flex items-center justify-between gap-4"><h2 className="break-all text-lg font-bold">{detail.name}</h2><button className="icon-button" aria-label="Close document details" onClick={() => setDetailId('')}>×</button></div><p className="mt-2 text-sm text-slate-500">{detail.description || 'No description'} · {detail.status}</p><div className="mt-5 flex flex-wrap gap-2">{detailFolder.permissions.upload && detail.status !== 'Archived' && <button className={secondary} onClick={() => open('upload', { document: detail })}>Upload new version</button>}{detailFolder.permissions.approve && detail.status !== 'Archived' && <button className={secondary} onClick={() => open('status', { document: detail })}>Change status</button>}{detailFolder.permissions.move && <button className={secondary} onClick={() => open('move', { document: detail })}>Move</button>}{detailFolder.permissions.archive && <button className={secondary} disabled={busy} onClick={() => mutate(detail.status === 'Archived' ? 'documents.restore' : 'documents.archive', { documentId: detail.id })}>{detail.status === 'Archived' ? 'Restore document' : 'Archive document'}</button>}</div><h3 className="mt-6 text-sm font-bold">Version history</h3><ul className="mt-3 divide-y divide-slate-100">{[...detail.versions].reverse().map((v) => <li key={v.version} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span>v{v.version} · {v.status}<span className="mt-1 block text-xs text-slate-400"><UserIdentity user={data.users.find((u) => u.id === v.uploadedBy)} /> · {formatDate(v.uploadedAt)} · {(v.size / 1024).toFixed(1)} KB</span></span><a className={secondary} href={`/api/workspace/download/${detail.id}?version=${v.version}`}>Download v{v.version}</a></li>)}</ul><h3 className="mt-5 text-sm font-bold">Comments</h3>{detail.comments.map((c) => <article key={c.id} className="mt-3 rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-500"><UserIdentity user={data.users.find((u) => u.id === c.userId) || { name: c.name }} /> · {formatDate(c.createdAt)}</p><p className="mt-2 whitespace-pre-wrap text-sm">{c.text}</p></article>)}{detailFolder.permissions.comment && <form className="mt-4 flex gap-2" onSubmit={submit('documents.comment', { documentId: detail.id })}><input name="text" required maxLength={2000} className="field" aria-label="Document comment" placeholder="Add a comment…" /><button className={primary} disabled={busy}>Post</button></form>}</section>}
          </>}
          </div>
        </>}
      </div>
    </main>
    {modal && <Dialog title={{ editTask: 'Edit task', taskComments: 'Task comments', resetPassword: 'Reset password', profile: 'Edit profile', editProject: 'Edit project', project: 'Create project', user: 'Add user', member: 'Assign project member', removeMember: 'Remove project access', deactivate: 'Deactivate user', task: 'Create task', folder: 'Create subfolder', rename: 'Rename folder', reassign: 'Reassign task attachments', permissions: 'Folder read access', upload: modal.document ? 'Upload a new version' : 'Upload document', status: 'Document status', move: 'Move document' }[modal.type]} onClose={() => !busy && setModal(null)}>
      {error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {modal.type === 'editProject' && admin && <form className="space-y-4" onSubmit={submit('projects.update', { projectId })}>
        <Field label="Project name"><input name="name" defaultValue={project.name} required maxLength={160} className="field" /></Field>
        <Field label="Client name (optional)"><input name="clientName" defaultValue={project.clientName || ''} maxLength={160} className="field" /></Field>
        <Field label="Description / specification"><textarea name="description" defaultValue={project.description} maxLength={2000} rows={4} className="field" /></Field>
        <Field label="Project ETA"><input type="date" name="eta" defaultValue={project.eta} required className="field" /></Field>
        <Field label="Project status"><Select name="status" aria-label="Project status" defaultValue={project.status || 'Planning'} className="field">{data.projectStatuses.map((status) => <option key={status}>{status}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Budget"><input name="budget" type="number" min="0" step="0.01" defaultValue={project.budget} required className="field" /></Field><Field label="Currency"><input name="currency" defaultValue={project.currency} required pattern="[A-Z]{3}" maxLength={3} className="field" /></Field></div>
        <p className="text-xs text-slate-500">Project ETA changes apply to new assignment defaults. Existing member ETAs remain unchanged.</p>
        <button disabled={busy} className={primary}>Save project</button>
      </form>}
      {modal.type === 'editTask' && <form className="space-y-4" onSubmit={submit('tasks.edit', { taskId: modal.task.id })}><Field label="Task title"><input name="title" className="field" defaultValue={modal.task.title} required maxLength={160} /></Field><Field label="Description"><textarea name="description" className="field" defaultValue={modal.task.description} maxLength={1000} /></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Priority"><Select name="priority" className="field" defaultValue={modal.task.priority || 'Medium'}>{TASK_PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</Select></Field><Field label="ETA"><input name="eta" type="date" className="field" defaultValue={modal.task.eta} required /></Field></div><Field label="Assign project member"><Select name="assigneeId" className="field" defaultValue={modal.task.assigneeId || ''}><option value="">Unassigned</option>{project.members.map((member) => <option key={member.userId} value={member.userId}>{nameOf(member.userId)}</option>)}</Select></Field><button disabled={busy} className={primary}>Save task</button></form>}
      {modal.type === 'taskComments' && <div className="space-y-4"><div className="max-h-80 space-y-3 overflow-y-auto">{(modal.task.comments || []).length ? modal.task.comments.map((comment) => <article key={comment.id} className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-600">{comment.userName} · {formatDate(comment.createdAt)}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{comment.text}</p></article>) : <p className="text-sm text-slate-500">No comments yet.</p>}</div><form className="flex gap-2" onSubmit={submit('tasks.comment', { taskId: modal.task.id })}><input name="text" className="field" placeholder="Write a comment…" required maxLength={2000} /><button disabled={busy} className={primary}>Post</button></form></div>}
      {modal.type === 'profile' && <ProfileForm user={user} busy={busy} onSave={(values) => mutate('users.profile', values)} />}
      {modal.type === 'resetPassword' && admin && <form className="space-y-4" onSubmit={submit('users.resetPassword', { userId: modal.user.id })}><p className="text-sm text-slate-600">Set a new password for <strong>{modal.user.name}</strong> ({modal.user.email}).</p><InitialPasswordField label="New password (12–128 characters)" /><Field label="Confirm new password"><input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} className="field" /></Field><p className="text-xs leading-5 text-slate-500">Keep a copy to share with the user. The password cannot be retrieved after saving. Existing sessions will be signed out.{modal.user.id === user.id && ' This includes your current session.'}</p><button disabled={busy} className={primary}>{busy ? 'Resetting…' : 'Reset password'}</button></form>}
      {modal.type === 'task' && <form className="space-y-4" onSubmit={submit('tasks.create', { projectId })}><Field label="Task title"><input name="title" className="field" required maxLength={160} autoFocus /></Field><Field label="Description"><textarea name="description" className="field" rows={4} maxLength={1000} placeholder="What needs to be done?" /></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Priority"><Select name="priority" aria-label="Task priority" defaultValue="Medium" required className="field">{TASK_PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</Select></Field><Field label="ETA"><input name="eta" type="date" required className="field" /></Field></div><button disabled={busy} className={primary}>Create task</button></form>}
      {modal.type === 'project' && <form className="space-y-4" onSubmit={submit('projects.create')}><Field label="Project name"><input name="name" className="field" required maxLength={160} /></Field><Field label="Client name (optional)"><input name="clientName" className="field" maxLength={160} placeholder="e.g. Acme Corporation" /></Field><Field label="Description"><textarea name="description" className="field" maxLength={2000} /></Field><Field label="Project ETA"><input type="date" name="eta" required className="field" /></Field><div className="grid grid-cols-2 gap-3"><Field label="Budget"><input type="number" name="budget" min="0" step="0.01" defaultValue="0" className="field" /></Field><Field label="Currency"><Select aria-label="Currency" name="currency" className="field">{['INR', 'USD', 'EUR', 'GBP'].map((v) => <option key={v}>{v}</option>)}</Select></Field></div><p className="text-xs leading-5 text-slate-500">All eleven standard project folders are created automatically. Assign a project manager from Members after creation.</p><button disabled={busy} className={primary}>Create project</button></form>}
      {modal.type === 'user' && <form className="space-y-4" onSubmit={submit('users.create')}><Field label="Full name"><input name="name" className="field" required maxLength={160} /></Field><Field label="Email"><input type="email" name="email" className="field" required /></Field><InitialPasswordField /><Field label="Role"><Select aria-label="Role" name="role" className="field">{data.roles.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}</Select></Field><button disabled={busy} className={primary}>Create account</button></form>}
      {modal.type === 'member' && admin && <MemberAssignmentForm data={data} project={project} initialUserId={modal.userId} busy={busy} onSave={(values) => mutate('projects.member', values)} />}
      {modal.type === 'removeMember' && admin && <form className="space-y-4" onSubmit={submit('projects.removeMember', { projectId, userId: modal.member.userId })}><p className="text-sm text-slate-600">Remove {nameOf(modal.member.userId)} from this project? Their uploaded files and history will remain. Direct reports will have their reporting line cleared for reassignment.</p><Field label="Reason"><textarea name="reason" required maxLength={500} className="field" /></Field><button disabled={busy} className={primary}>Remove access</button></form>}
      {modal.type === 'deactivate' && <div className="space-y-4"><p className="text-sm text-slate-600">Deactivate {modal.user.name}? Their sessions will end and their history will remain available.</p><button disabled={busy} className={primary} onClick={() => mutate('users.deactivate', { userId: modal.user.id })}>Deactivate account</button></div>}
      {(modal.type === 'folder' || modal.type === 'rename') && <form className="space-y-4" onSubmit={submit(modal.type === 'folder' ? 'folders.create' : 'folders.rename', modal.type === 'folder' ? { parentId: folderId } : { folderId })}><Field label="Folder name"><input name="name" defaultValue={modal.type === 'rename' ? folder.name : ''} required maxLength={80} className="field" /></Field>{modal.type === 'folder' && folder.area === 'tasks' && !folder.taskId && <><Field label="Task ID"><input name="taskId" required className="field" /></Field><Field label="Team"><Select aria-label="Team" name="team" className="field">{['backend', 'frontend', 'qa'].map((t) => <option key={t}>{t}</option>)}</Select></Field><Field label="Assignee"><Select aria-label="Assignee" name="assigneeId" required className="field"><option value="">Select assignee</option>{project.members.map((m) => <option key={m.userId} value={m.userId} data-person-name={nameOf(m.userId)} data-avatar={data.users.find((u) => u.id === m.userId)?.avatar}>{nameOf(m.userId)}</option>)}</Select></Field><Field label="Task ETA"><input type="date" name="eta" required className="field" /></Field></>}<button disabled={busy} className={primary}>Save folder</button></form>}
      {modal.type === 'reassign' && <form className="space-y-4" onSubmit={submit('folders.reassign', { folderId })}><p className="text-sm text-slate-500">Assignment changes apply immediately to this task's folders, documents, and history.</p><Field label="New assignee"><Select aria-label="New assignee" name="assigneeId" required className="field"><option value="">Select a team member</option>{project.members.filter((m) => m.teams.includes(folder.team)).map((m) => <option key={m.userId} value={m.userId} data-person-name={nameOf(m.userId)} data-avatar={data.users.find((u) => u.id === m.userId)?.avatar}>{nameOf(m.userId)}</option>)}</Select></Field><Field label="Assignment ETA"><input name="eta" type="date" required className="field" /></Field><Field label="Reason"><textarea name="reason" required maxLength={500} className="field" /></Field><button disabled={busy} className={primary}>Save assignment</button></form>}
      {modal.type === 'permissions' && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); mutate('folders.permissions', { folderId, readers: new FormData(event.currentTarget).getAll('readers') }); }}><p className="text-sm text-slate-500">Grant additional read, download, and comment access to this folder. Role and task assignment restrictions still apply. Existing subfolders keep their own access settings.</p>{project.members.map((m) => <label key={m.userId} className="flex items-center gap-3 text-sm"><input name="readers" type="checkbox" value={m.userId} defaultChecked={folder.readers.includes(m.userId)} /><UserIdentity user={data.users.find((u) => u.id === m.userId)} /></label>)}<button disabled={busy} className={primary}>Save read access</button></form>}
      {modal.type === 'upload' && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); form.set('folderId', modal.document?.folderId || folderId); if (modal.document) form.set('documentId', modal.document.id); mutate('', form, true); }}><Field label="File (up to 5 MB)"><input name="file" type="file" required className="field" /></Field>{!modal.document && <><Field label="Document type"><Select aria-label="Document type" name="type" className="field">{['Requirements', 'Scope of Work', 'Architecture', 'API Documentation', 'UI/UX', 'Test Plan', 'QA Evidence', 'Release Notes', 'Meeting Notes', 'Other'].map((t) => <option key={t}>{t}</option>)}</Select></Field><Field label="Description"><textarea name="description" maxLength={2000} className="field" /></Field></>}<p className="text-xs text-slate-500">Previous versions are retained. New uploads start in Draft status.</p><button disabled={busy} className={primary}>{busy ? 'Uploading…' : 'Upload document'}</button></form>}
      {modal.type === 'status' && <form className="space-y-4" onSubmit={submit('documents.status', { documentId: modal.document.id })}><Field label="Status"><Select aria-label="Status" name="status" defaultValue={modal.document.status} className="field">{['Draft', 'Under Review', 'Approved', 'Rejected'].map((s) => <option key={s}>{s}</option>)}</Select></Field><button disabled={busy} className={primary}>Save status</button></form>}
      {modal.type === 'move' && <form className="space-y-4" onSubmit={submit('documents.move', { documentId: modal.document.id })}><Field label="Destination folder"><Select aria-label="Destination folder" name="folderId" className="field" required>{folders.filter((f) => f.permissions.upload && f.id !== modal.document.folderId).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field><button disabled={busy} className={primary}>Move document</button></form>}
    </Dialog>}
  </div>;
}
