'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

const button = 'rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50';

export default function TaskDetailsPage() {
  const { taskId } = useParams();
  const router = useRouter();
  const [task, setTask] = useState(null);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  useEffect(() => { fetch('/api/workspace/snapshot', { cache: 'no-store' }).then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error); const found = (body.tasks || []).find((entry) => entry.id === taskId); if (!found) throw new Error('Task not found.'); setTask(found); }).catch((reason) => setError(reason.message)); }, [taskId]);
  async function postComment(event) { event.preventDefault(); const response = await fetch('/api/workspace/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'tasks.comment', taskId, text: comment }) }); const body = await response.json(); if (!response.ok) { setError(body.error); return; } setComment(''); setTask((current) => ({ ...current, comments: [...(current.comments || []), { ...body, userName: 'You' }] })); }
  if (error) return <main className="mx-auto max-w-3xl p-8"><p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">{error}</p><button className={`${button} mt-4`} onClick={() => router.back()}>Back to tasks</button></main>;
  if (!task) return <main className="grid min-h-screen place-items-center"><p>Loading task…</p></main>;
  return <main className="min-h-screen bg-slate-50 p-5 sm:p-8"><div className="mx-auto max-w-4xl space-y-6"><button className={button} onClick={() => router.back()}>← Back to tasks</button><section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Task details</p><h1 className="mt-2 text-3xl font-extrabold text-slate-900">{task.title}</h1></div><span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700">{task.status}</span></div><div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3"><div><p className="text-xs text-slate-400">Priority</p><p className="mt-1 font-bold">{task.priority || 'Medium'}</p></div><div><p className="text-xs text-slate-400">ETA</p><p className="mt-1 font-bold">{task.eta || 'Not set'}</p></div><div><p className="text-xs text-slate-400">Assigned to</p><p className="mt-1 font-bold">{task.assigneeName || 'Unassigned'}</p></div></div><p className="mt-6 whitespace-pre-wrap leading-7 text-slate-600">{task.description || 'No description provided.'}</p></section><section className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-bold">Comment thread</h2><div className="mt-4 space-y-3">{task.comments?.length ? task.comments.map((entry) => <article key={entry.id} className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-600">{entry.userName} · {new Date(entry.createdAt).toLocaleString()}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{entry.text}</p></article>) : <p className="text-sm text-slate-500">No comments yet.</p>}</div><form className="mt-5 flex gap-2" onSubmit={postComment}><input className="field" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write a comment…" maxLength={2000} required /><button className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700">Post</button></form></section></div></main>;
}
