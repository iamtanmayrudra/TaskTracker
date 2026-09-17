'use client';

import { useState } from 'react';
import Select from '@/components/forms/select';
import UserIdentity from '@/components/user-identity';

const button = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400';
const label = (value) => value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const teams = ['backend', 'frontend', 'qa'];

export default function UserDirectory({ users, currentUser, project, onAdd, onAssign, onDeactivate, onResetPassword, RoleBadge }) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [team, setTeam] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [status, setStatus] = useState('');
  const [view, setView] = useState('list');
  const admin = currentUser.role === 'SUPER_ADMIN';
  const projects = [...new Map(users.flatMap((user) => user.assignments.map((assignment) => [assignment.projectId, assignment.projectName]))).entries()];
  const assignmentMatches = (assignment) => (!projectFilter || assignment.projectId === projectFilter) && (!team || assignment.teams.includes(team));
  const filtered = users.filter((user) => {
    const matchesScope = (!projectFilter && !team) || user.assignments.some(assignmentMatches);
    const text = `${user.name} ${user.email} ${label(user.role)} ${user.skills} ${user.assignments.filter(assignmentMatches).map((a) => `${a.projectName} ${a.reportsToName || ''} ${a.teams.join(' ')}`).join(' ')}`.toLocaleLowerCase();
    return matchesScope && (!role || user.role === role) && (!status || (status === 'active' ? user.active : !user.active)) && text.includes(query.trim().toLocaleLowerCase());
  });
  const reset = () => { setQuery(''); setRole(''); setTeam(''); setProjectFilter(''); setStatus(''); };
  const actions = (user) => admin && <div className="flex flex-wrap gap-2">
    {user.active && project && <button className={button} onClick={() => onAssign(user)}>Assign resource</button>}
    {user.active && user.id !== currentUser.id && <button className={button} onClick={() => onDeactivate(user)}>Deactivate</button>}
  </div>;
  const statusLabel = (user) => <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${user.active ? 'text-emerald-700' : 'text-slate-500'}`}><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${user.active ? 'bg-emerald-500' : 'bg-slate-400'}`} />{user.active ? 'Active' : 'Inactive'}</span>;
  const card = (user) => <article key={user.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><UserIdentity user={user} /><div className="flex flex-wrap items-center gap-2"><RoleBadge role={user.role} />{statusLabel(user)}</div>{user.skills && <p className="break-words text-xs text-slate-500">{user.skills}</p>}<div className="text-xs text-indigo-600">{user.assignments.filter(assignmentMatches).map((a) => <p key={a.projectId}>{a.projectName} · Reports to: {a.reportsToName || 'Unassigned'}</p>)}</div>{actions(user)}</article>;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-800">{admin ? 'People & teams' : 'My team members'}</h2><p className="mt-1 text-sm text-slate-500">{admin ? 'Search all accounts and assign resources to any project team.' : 'Search members within your assigned project and team scope.'}</p></div>{admin && <button className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700" onClick={onAdd}>Add user</button>}</div>
    {admin && project && <p className="text-xs text-slate-500">Resource assignments use the current project: <strong>{project.name}</strong>.</p>}
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-5">
      <label className="text-xs font-semibold text-slate-600">Search users<input type="search" className="field mt-2" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, email, skills…" /></label>
      <label className="text-xs font-semibold text-slate-600">Role<Select aria-label="Filter users by role" className="field mt-2" value={role} onChange={(event) => setRole(event.target.value)}><option value="">All roles</option>{[...new Set(users.map((user) => user.role))].map((value) => <option key={value} value={value}>{label(value)}</option>)}</Select></label>
      <label className="text-xs font-semibold text-slate-600">Team<Select aria-label="Filter users by team" className="field mt-2" value={team} onChange={(event) => setTeam(event.target.value)}><option value="">All teams</option>{teams.filter((value) => admin || users.some((user) => user.assignments.some((a) => a.teams.includes(value)))).map((value) => <option key={value} value={value}>{label(value)}</option>)}</Select></label>
      <label className="text-xs font-semibold text-slate-600">Project<Select searchable aria-label="Filter users by project" className="field mt-2" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)}><option value="">All projects</option>{projects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></label>
      <label className="text-xs font-semibold text-slate-600">Status<Select aria-label="Filter users by status" className="field mt-2" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></Select></label>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><p role="status" className="text-sm text-slate-500">{filtered.length} of {users.length} users</p><button onClick={reset} className="text-xs font-semibold text-indigo-600">Clear filters</button></div><div className="inline-flex gap-1 rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="User view">{[['list', 'List view'], ['flow', 'Flow Chart view']].map(([value, title]) => <button key={value} aria-pressed={view === value} onClick={() => setView(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${view === value ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'}`}>{title}</button>)}</div></div>
    {!filtered.length ? <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center"><h3 className="font-semibold">No users found</h3><p className="mt-2 text-sm text-slate-500">Try different filters or search terms.</p></div> : view === 'list' ? <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500"><tr>{['User', 'Role', 'Projects / teams', 'Status', ...(admin ? ['Password', 'Actions'] : [])].map((heading) => <th key={heading} className="px-5 py-3">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{filtered.map((user) => <tr key={user.id}><td className="min-w-56 px-5 py-4"><UserIdentity user={user} /><p className="mt-2 break-all text-xs text-slate-500">{user.email}</p>{user.skills && <p className="mt-1 text-xs text-slate-500">{user.skills}</p>}</td><td className="px-5 py-4"><RoleBadge role={user.role} /></td><td className="px-5 py-4">{user.assignments.filter(assignmentMatches).map((assignment) => <p key={assignment.projectId} className="mb-1 text-xs text-slate-600"><strong>{assignment.projectName}</strong> · {assignment.teams.map(label).join(', ') || 'Project management'}<span className="mt-1 block text-indigo-600">Reports to: {assignment.reportsToName || 'Unassigned'}</span></p>)}{!user.assignments.length && <span className="text-xs text-slate-400">Unassigned</span>}</td><td className="px-5 py-4">{statusLabel(user)}</td>{admin && <td className="px-5 py-4"><span aria-label="Password is stored securely and cannot be retrieved" className="tracking-widest text-slate-500">••••••••</span><div className="mt-2"><button className={button} onClick={() => onResetPassword(user)} aria-label={`Reset password for ${user.name}`}>Reset password</button></div></td>}{admin && <td className="px-5 py-4">{actions(user)}</td>}</tr>)}</tbody></table></div> : <div className="space-y-6">
      <p className="text-xs text-slate-500">Project → team → assigned members. Members assigned to multiple teams appear in each branch.</p>
      {projects.filter(([id]) => (!projectFilter || id === projectFilter) && filtered.some((user) => user.assignments.some((a) => a.projectId === id && assignmentMatches(a)))).map(([id, name]) => <section key={id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6" aria-label={`${name} team chart`}>
        <div className="mx-auto max-w-sm rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-3 text-center text-sm font-bold text-indigo-800">{name}</div>
        <div aria-hidden="true" className="mx-auto h-6 w-px bg-indigo-200" />
        <div className="grid gap-5 border-t border-indigo-200 pt-5 lg:grid-cols-3">
          {[...(!team ? ['management'] : []), ...teams.filter((value) => !team || value === team)].map((group) => {
            const people = filtered.filter((user) => user.assignments.some((a) => a.projectId === id && (group === 'management' ? !a.teams.length : a.teams.includes(group))));
            if (!people.length) return null;
            return <div key={group} className="relative space-y-3 before:absolute before:-top-5 before:left-1/2 before:h-5 before:w-px before:bg-indigo-200"><h3 className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-xs font-bold text-slate-600">{group === 'management' ? 'Project management' : `${label(group)} team`} · {people.length}</h3>{people.map(card)}</div>;
          })}
        </div>
      </section>)}
      {filtered.some((user) => !user.assignments.length) && <section className="rounded-2xl border border-dashed border-slate-300 p-5"><h3 className="mb-4 text-sm font-bold text-slate-600">Unassigned accounts</h3><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.filter((user) => !user.assignments.length).map(card)}</div></section>}
    </div>}
  </div>;
}
