function PlusIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
}

export default function AppHeader({ dateLabel, onMenuOpen, onCreateTask }) {
  return <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-4 backdrop-blur sm:px-8 lg:px-10">
    <div className="flex items-center gap-3">
      <button className="icon-button lg:hidden" onClick={onMenuOpen} aria-label="Open navigation">☰</button>
      <div><h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">My tasks</h1><p className="mt-0.5 text-sm text-slate-500">{dateLabel}</p></div>
    </div>
    <button onClick={onCreateTask} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-200"><PlusIcon />Add task</button>
  </header>;
}
