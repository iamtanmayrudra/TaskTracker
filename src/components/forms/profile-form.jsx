'use client';

import { useRef, useState } from 'react';
import { Avatar } from '@/components/user-identity';

export default function ProfileForm({ user, busy, onSave }) {
  const photoInput = useRef(null);
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  async function photoChanged(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(''); setProcessing(true);
    let bitmap;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a JPEG, PNG, or WebP photo up to 5 MB.');
      bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 256;
      const context = canvas.getContext('2d');
      const size = Math.min(bitmap.width, bitmap.height);
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, 256, 256);
      context.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 256, 256);
      setAvatar(canvas.toDataURL('image/jpeg', 0.85));
    } catch (error) { setError(error.message || 'Unable to read this photo.'); }
    finally { bitmap?.close(); setProcessing(false); }
  }
  return <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSave({ ...Object.fromEntries(new FormData(event.currentTarget)), avatar }); }}>
    <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="shrink-0 rounded-full bg-white p-1.5 shadow-sm ring-1 ring-slate-200"><Avatar user={{ ...user, avatar }} /></div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800">Profile picture</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">JPEG, PNG, or WebP · Up to 5 MB</p>
        <input ref={photoInput} type="file" aria-label="Profile picture" accept="image/jpeg,image/png,image/webp" disabled={processing || busy} onChange={photoChanged} className="hidden" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled={processing || busy} onClick={() => photoInput.current?.click()} className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:cursor-not-allowed disabled:opacity-50">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4m-4 4 4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
            {processing ? 'Processing…' : avatar ? 'Change photo' : 'Upload photo'}
          </button>
          {avatar && <button type="button" disabled={processing || busy} onClick={() => setAvatar('')} className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200 disabled:opacity-50">Remove photo</button>}
        </div>
        <p className="mt-2 text-[11px] leading-4 text-slate-400" aria-live="polite">{processing ? 'Preparing your photo…' : 'Automatically cropped to a square. Save your profile to apply.'}</p>
      </div>
    </div>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    <label className="block text-sm font-semibold text-slate-700">Full name<input name="name" defaultValue={user.name} required maxLength={160} className="field mt-2" /></label>
    <label className="block text-sm font-semibold text-slate-700">Email<input value={user.email} readOnly className="field mt-2 !bg-slate-50" /></label>
    <label className="block text-sm font-semibold text-slate-700">Technology stack / skills<textarea name="skills" defaultValue={user.skills || ''} maxLength={500} rows={3} placeholder="e.g. React, TypeScript, Node.js, Playwright" className="field mt-2" /></label>
    <p className="text-xs text-slate-500">Your assigned role is managed by your administrator.</p>
    <button disabled={busy || processing} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">{processing ? 'Processing photo…' : busy ? 'Saving…' : 'Save profile'}</button>
  </form>;
}
