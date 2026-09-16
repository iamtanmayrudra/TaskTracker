'use client';

import { useState } from 'react';
import UserIdentity from '@/components/user-identity';

const button = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400';

export default function ProjectMembership({ project, users, admin, onAssign, onEdit, onRemove }) {
  const [view, setView] = useState('list');
  const person = (id) => users.find((user) => user.id === id);
  const groups = [...new Set(project.members.map((member) => member.reportsToId || ''))];
  const actions = (member) => admin && <div className="flex flex-wrap gap-2"><button className={button} onClick={() => onEdit(member)}>Edit assignment</button><button className={button} onClick={() => onRemove(member)}>Remove access</button></div>;
  const supervisor = (id) => id && person(id) ? <UserIdentity user={person(id)} /> : <span className="text-xs text-slate-400">{id ? 'Supervisor unavailable' : 'No reporting supervisor assigned'}</span>;

  return <section className="space-y-4" aria-label="Project membership">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Project membership</h2><p className="mt-1 text-sm text-slate-500">{project.members.length} members · Reporting relationships, team scope, and assignment dates.</p></div>{admin && <button className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700" onClick={onAssign}>Assign member</button>}</div>
    <div className="inline-flex gap-1 rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Membership view">{[['list', 'List view'], ['table', 'Table view']].map(([value, title]) => <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)} className={`rounded-lg px-4 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${view === value ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'}`}>{title}</button>)}</div>
    {!project.members.length ? <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No members assigned to this project yet.</div> : view === 'list' ? <div className="space-y-5">{groups.map((id) => <section key={id || 'unassigned'} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4"><div><h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{id ? 'Reports to' : 'Unassigned reporting line'}</h3>{supervisor(id)}</div><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-500">{project.members.filter((member) => (member.reportsToId || '') === id).length} direct reports</span></div>
      <div className="divide-y divide-slate-100">{project.members.filter((member) => (member.reportsToId || '') === id).map((member) => <article key={member.userId} className="flex flex-wrap items-center justify-between gap-4 p-5"><div className="border-l-2 border-indigo-100 pl-4"><UserIdentity user={person(member.userId)} /><p className="mt-2 text-xs text-slate-500">{member.teams.join(', ') || 'Project management'} · ETA {member.eta}</p></div>{actions(member)}</article>)}</div>
    </section>)}</div> : <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><caption className="sr-only">Project members and their reporting supervisors</caption><thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500"><tr>{['Member / designation', 'Reports to', 'Team', 'Assignment ETA', ...(admin ? ['Actions'] : [])].map((title) => <th key={title} scope="col" className="px-5 py-3">{title}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{project.members.map((member) => <tr key={member.userId}><td className="min-w-56 px-5 py-4"><UserIdentity user={person(member.userId)} /></td><td className="min-w-56 px-5 py-4">{supervisor(member.reportsToId)}</td><td className="px-5 py-4 text-xs text-slate-600">{member.teams.join(', ') || 'Project management'}</td><td className="whitespace-nowrap px-5 py-4 text-xs text-slate-600">{member.eta}</td>{admin && <td className="px-5 py-4">{actions(member)}</td>}</tr>)}</tbody></table></div>}
  </section>;
}
