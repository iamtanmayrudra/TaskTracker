'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/feedback/toast-provider';

export default function LoginPage() {
  const router = useRouter();
  const showToast = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [firstSetup, setFirstSetup] = useState(false);
  const [canRegister, setCanRegister] = useState(false);
  const [registering, setRegistering] = useState(false);
  const setup = firstSetup || registering; // either mode creates a Super Admin account
  const minPassword = firstSetup ? 12 : 8;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/workspace/session').then(async (response) => {
      const data = await response.json();
      if (data.user) { router.replace('/dashboard'); return; }
      if (response.status !== 401 && !response.ok) throw new Error(data.error || 'Unable to load sign-in.');
      // Show the first-time setup form only where the server allows it; otherwise default to sign-in.
      setFirstSetup(Boolean(data.setupRequired) && data.setupAllowed !== false);
      setCanRegister(data.registrationOpen !== false);
    }).catch((error) => setError(error.message)).finally(() => setLoading(false));
  }, [router]);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const response = await fetch(`/api/workspace/${firstSetup ? 'setup' : registering ? 'register' : 'login'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      showToast(firstSetup ? 'Workspace created successfully.' : registering ? 'Account created successfully.' : 'Signed in successfully.');
      router.replace('/dashboard'); router.refresh();
    } catch (error) { setError(error.message || 'Unable to sign in. Please try again.'); }
    finally { setBusy(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4 sm:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 lg:grid-cols-2">
        <section className="relative flex flex-col justify-between bg-indigo-600 p-8 text-white sm:p-12">
          <a href="/" className="inline-flex w-fit items-center gap-3 text-xl font-extrabold tracking-tight" aria-label="MyTask home">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-6 w-6" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="m5 12 4 4L19 6" /></svg>
            </span>
            MyTask
          </a>
          <div className="py-10 lg:py-16">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-200">A little focus. A lot of progress.</p>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Make room for<br />what matters.</h2>
            <p className="mt-5 max-w-sm text-sm leading-7 text-indigo-100">Bring your daily work, priorities, and deadlines together in one calm, organized workspace.</p>
            <ul className="mt-8 space-y-4 text-sm font-semibold">
              {['Plan your day with clear priorities', 'Keep every deadline in sight', 'Celebrate each completed task'].map((item) => <li key={item} className="flex items-center gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-xs" aria-hidden="true">✓</span>{item}</li>)}
            </ul>
          </div>
          <p className="text-xs text-indigo-200">Your day, at a glance. Your work, under control.</p>
        </section>

        <section className="flex flex-col justify-center p-8 sm:p-12">
          <p className="text-xs font-extrabold uppercase tracking-[.16em] text-indigo-600">Your team workspace</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{firstSetup ? 'Set up your workspace' : registering ? 'Create your account' : 'Welcome back'}</h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">{firstSetup ? 'Create the first Super Admin account to organize projects, teams, and documents.' : registering ? 'Register a Super Admin account to organize projects, teams, and documents.' : 'Sign in to access your projects and team documents.'}</p>
          {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {setup && <div><label htmlFor="name" className="mb-2 block text-sm font-bold text-slate-700">Your name</label><input id="name" name="name" autoComplete="name" required maxLength={160} className="field" placeholder="Full name" /></div>}
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-bold text-slate-700">Email address</label>
              <input id="email" name="email" type="email" autoComplete="username" required className="field" placeholder="you@example.com" />
            </div>
            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-bold text-slate-700">Password</label>
              <div className="relative">
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={setup ? 'new-password' : 'current-password'} minLength={setup ? minPassword : undefined} maxLength={128} required className="field pr-12" placeholder={setup ? `At least ${minPassword} characters` : 'Enter your password'} />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="absolute inset-y-1 right-1 flex w-10 items-center justify-center rounded-lg text-indigo-600 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                    {showPassword ? <><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c7 0 10 7 10 7a17 17 0 0 1-3 4M6.2 6.2C3.4 8.1 2 12 2 12s3 7 10 7a11 11 0 0 0 5.8-1.8" /></> : <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>}
                  </svg>
                </button>
              </div>
            </div>
            <button type="submit" disabled={busy || loading} className="w-full rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-200 disabled:opacity-50">{loading ? 'Loading…' : busy ? 'Please wait…' : firstSetup ? 'Create workspace' : registering ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></button>
          </form>
          <p className="mt-8 text-center text-xs leading-5 text-slate-400">
            {firstSetup ? 'First-time setup is available only until an administrator is created.' : registering ? <>Already have an account? <button type="button" className="font-bold text-indigo-600 hover:underline" onClick={() => { setRegistering(false); setError(''); }}>Sign in</button></> : canRegister ? <>Need an account? <button type="button" className="font-bold text-indigo-600 hover:underline" onClick={() => { setRegistering(true); setError(''); }}>Register as Super Admin</button></> : 'Need an account? Contact your workspace administrator.'}
          </p>
        </section>
      </div>
    </main>
  );
}
