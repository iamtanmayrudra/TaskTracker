'use client';

import { useState } from 'react';
import Select from '@/components/forms/select';

const higherRoles = { SUPER_ADMIN: [], PROJECT_MANAGER: ['SUPER_ADMIN'], TEAM_LEAD: ['SUPER_ADMIN', 'PROJECT_MANAGER'], QA_LEAD: ['SUPER_ADMIN', 'PROJECT_MANAGER'], BACKEND_DEVELOPER: ['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'], FRONTEND_DEVELOPER: ['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'], QA_MEMBER: ['SUPER_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'QA_LEAD'] };
const label = (role) => role.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function MemberAssignmentForm({ data, project, initialUserId, busy, onSave }) {
  const [userId, setUserId] = useState(initialUserId || '');
  const target = data.users.find((user) => user.id === userId);
  const assignment = project.members.find((member) => member.userId === userId);
  const supervisors = data.users.filter((user) => user.active && user.id !== userId && (higherRoles[target?.role] || []).includes(user.role) && (user.role === 'SUPER_ADMIN' || project.members.some((member) => member.userId === user.id)));
  return <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); onSave({ ...Object.fromEntries(form), teams: form.getAll('teams'), projectId: project.id }); }}>
    <label className="block text-sm font-semibold text-slate-700">Member<Select searchable name="userId" aria-label="Assigned member" className="field mt-2" required value={userId} onChange={(event) => setUserId(event.target.value)}><option value="">Select a member</option>{data.users.filter((user) => user.active).map((user) => <option key={user.id} value={user.id} data-person-name={user.name} data-avatar={user.avatar}>{user.name} — {label(user.role)}</option>)}</Select></label>
    <div key={userId} className="space-y-4">
      <label className="block text-sm font-semibold text-slate-700">Reports to<Select searchable name="reportsToId" aria-label="Reports to" className="field mt-2" defaultValue={assignment?.reportsToId || ''}><option value="">Unassigned reporting line</option>{supervisors.map((user) => <option key={user.id} value={user.id} data-person-name={user.name} data-avatar={user.avatar}>{user.name} — {label(user.role)}</option>)}</Select></label>
      <p className="text-xs leading-5 text-slate-500">Choose the resource’s lead, project manager, or Super Admin. PMs and leads can view only people reporting to them, directly or through their assigned leads.</p>
      <fieldset><legend className="mb-2 text-sm font-semibold text-slate-700">Team scope</legend><div className="flex flex-wrap gap-4">{['backend', 'frontend', 'qa'].map((team) => <label key={team} className="flex items-center gap-2 text-sm"><input type="checkbox" name="teams" value={team} defaultChecked={assignment?.teams.includes(team)} />{label(team)}</label>)}</div></fieldset>
      <label className="block text-sm font-semibold text-slate-700">Assignment ETA<input name="eta" type="date" defaultValue={assignment?.eta || project.eta || ''} required className="field mt-2" /></label>
      <label className="block text-sm font-semibold text-slate-700">Assignment reason<textarea name="reason" required maxLength={500} className="field mt-2" /></label>
    </div>
    {target?.role === 'PROJECT_MANAGER' && <p className="text-xs text-slate-500">Replacing the Project Manager removes the previous manager’s access and clears their direct reporting assignments for reassignment.</p>}
    <button disabled={busy} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">Save assignment</button>
  </form>;
}
