'use client';

import { useState } from 'react';

export function Avatar({ user }) {
  const [failed, setFailed] = useState('');
  const name = user?.name || 'Former member';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-indigo-100 bg-indigo-50 text-xs font-bold text-indigo-700" aria-hidden="true">
    {user?.avatar && failed !== user.avatar ? <img src={user.avatar} alt="" width={40} height={40} className="h-full w-full object-cover" onError={() => setFailed(user.avatar)} /> : initials}
  </span>;
}

export default function UserIdentity({ user }) {
  return <span className="inline-flex min-w-0 items-center gap-3 align-middle"><Avatar user={user} /><span className="min-w-0"><span className="block break-words text-sm font-semibold text-slate-800">{user?.name || 'Former member'}</span>{user?.role && <span className="block text-xs font-normal text-slate-500">{user.role.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</span>}</span></span>;
}
