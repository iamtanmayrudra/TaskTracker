'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext(null);

function Toast({ toast, dismiss }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => dismiss(toast.id), 5000);
    return () => clearTimeout(timer);
  }, [toast.id, dismiss, paused]);

  const isError = toast.kind === 'error';
  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} className={`pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white p-4 shadow-xl ${isError ? 'border-rose-200' : 'border-emerald-200'}`}>
      <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-full font-bold ${isError ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>{isError ? '!' : '✓'}</span>
      <div role={isError ? 'alert' : 'status'} aria-atomic="true" className="min-w-0 flex-1">
        <p className="text-sm font-bold text-slate-900">{isError ? 'Something went wrong' : 'Success'}</p>
        <p className="mt-1 break-words text-sm text-slate-600">{toast.message}</p>
      </div>
      <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification" className="rounded-lg px-2 py-0.5 text-lg leading-6 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400">×</button>
    </div>
  );
}

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const showToast = useCallback((message, kind = 'success') => {
    const id = ++nextId.current;
    setToasts((current) => [...current.slice(-3), { id, message, kind }]);
  }, []);
  const dismiss = useCallback((id) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div aria-label="Notifications" className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col gap-3 sm:left-auto sm:right-6 sm:w-96">
        {toasts.map((toast) => <Toast key={toast.id} toast={toast} dismiss={dismiss} />)}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const showToast = useContext(ToastContext);
  if (!showToast) throw new Error('useToast must be used inside ToastProvider.');
  return showToast;
}
