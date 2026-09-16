'use client';

import { useEffect, useState } from 'react';
import Select from '@/components/forms/select';
import UserIdentity from '@/components/user-identity';

function duration(entry, clock) { return Math.max(0, Math.floor(((entry.endedAt ? Date.parse(entry.endedAt) : clock) - Date.parse(entry.startedAt)) / 1000)); }
function format(seconds) { return `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; }

export default function TimeTracking({ data, project, busy, onAction, compact = false }) {
  const [clock, setClock] = useState(Date.now());
  const [team, setTeam] = useState('');
  const [note, setNote] = useState('');
  const [person, setPerson] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  useEffect(() => { const offset = Date.parse(data.serverTime) - Date.now(); const tick = () => setClock(Date.now() + offset); tick(); const interval = setInterval(tick, 1000); return () => clearInterval(interval); }, [data.serverTime]);
  useEffect(() => { setTeam(''); setNote(''); }, [project?.id]);
  const developer = ['BACKEND_DEVELOPER', 'FRONTEND_DEVELOPER', 'QA_MEMBER'].includes(data.user.role);
  const entries = data.timeEntries || [];
  const running = entries.find((entry) => entry.userId === data.user.id && !entry.endedAt);
  const teams = project?.members.find((member) => member.userId === data.user.id)?.teams || [];
  const selectedTeam = teams.includes(team) ? team : teams[0] || '';
  const filtered = entries.filter((entry) => (!person || entry.userId === person) && (!projectFilter || entry.projectId === projectFilter));
  const total = filtered.reduce((sum, entry) => sum + duration(entry, clock), 0);
  return <section className="space-y-4 rounded-2xl border border-indigo-100 bg-white p-5" aria-label={developer ? 'My project timer' : 'Team time tracking'}>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-slate-800">{developer ? 'My project timer' : 'Team time tracking'}</h2><p className="mt-1 text-xs text-slate-500">{developer ? 'Track time on your assigned projects. Your leads and project manager can view these records.' : 'Recorded involvement within your project and team scope.'}</p></div>{!compact && <span className="rounded-xl bg-indigo-50 px-4 py-2 font-mono text-sm font-bold text-indigo-700">Total {format(total)}</span>}</div>
    {developer && <div className="rounded-xl bg-slate-50 p-4">
      {running ? <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold text-emerald-700">● Timer running · {running.projectName} · {running.team}</p><p role="timer" aria-label="Elapsed work time" className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-800">{format(duration(running, clock))}</p><p className="mt-1 text-xs text-slate-500">{running.note || 'Project work'}</p></div><button disabled={busy} onClick={() => onAction('time.stop', { entryId: running.id })} className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50">Stop timer</button></div> : <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); onAction('time.start', { projectId: project?.id, team: selectedTeam, note }); }}>
        <div className="w-full text-sm font-semibold text-slate-700">{project ? `Project: ${project.name}` : 'Select an assigned project to start tracking.'}</div>
        <label className="min-w-36 flex-1 text-xs font-semibold text-slate-600">Team<Select aria-label="Timer team" className="field mt-2" value={selectedTeam} onChange={(event) => setTeam(event.target.value)} disabled={!teams.length}>{teams.map((value) => <option key={value}>{value}</option>)}</Select></label>
        <label className="min-w-48 flex-[2] text-xs font-semibold text-slate-600">What are you working on?<input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Optional work description" className="field mt-2" /></label>
        <button disabled={busy || !project || !selectedTeam || ['Completed', 'Cancelled'].includes(project?.status)} className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">Start timer</button>
      </form>}
      <p className="mt-3 text-xs text-slate-400">The timer continues through refreshes and sign-out until stopped. Stop it when you finish working.</p>
    </div>}
    {!compact && <>
      <div className="flex flex-wrap gap-3"><label className="min-w-48 flex-1 text-xs font-semibold text-slate-600">Project<Select searchable aria-label="Time report project" value={projectFilter} className="field mt-2" onChange={(event) => setProjectFilter(event.target.value)}><option value="">All projects</option>{[...new Map(entries.map((entry) => [entry.projectId, entry.projectName])).entries()].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></label>{!developer && <label className="min-w-48 flex-1 text-xs font-semibold text-slate-600">Team member<Select searchable aria-label="Time report member" value={person} className="field mt-2" onChange={(event) => setPerson(event.target.value)}><option value="">All members</option>{[...new Map(entries.map((entry) => [entry.userId, entry.user])).entries()].map(([id, user]) => <option key={id} value={id}>{user.name}</option>)}</Select></label>}</div>
      {!filtered.length ? <p className="py-6 text-center text-sm text-slate-500">No time recorded yet.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500"><tr>{['Member', 'Project / work', 'Started', 'Duration', 'Status'].map((heading) => <th key={heading} className="px-3 py-3">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{filtered.map((entry) => <tr key={entry.id}><td className="px-3 py-3"><UserIdentity user={entry.user} /></td><td className="px-3 py-3"><p className="font-semibold">{entry.projectName}</p><p className="mt-1 text-xs text-slate-500">{entry.team} · {entry.note || 'Project work'}</p></td><td className="px-3 py-3 text-xs text-slate-500">{new Date(entry.startedAt).toLocaleString()}</td><td className="px-3 py-3 font-mono tabular-nums">{format(duration(entry, clock))}</td><td className="px-3 py-3 text-xs"><span className={entry.endedAt ? 'text-slate-500' : 'font-semibold text-emerald-700'}>{entry.endedAt ? 'Stopped' : 'Running'}</span>{entry.stopReason && <p className="mt-1 text-slate-400">{entry.stopReason}</p>}</td></tr>)}</tbody></table></div>}
    </>}
  </section>;
}
