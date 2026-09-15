export default function AppFooter() {
  return <footer className="border-t border-slate-200 bg-white px-4 py-5 sm:px-8 lg:px-10">
    <div className="mx-auto flex max-w-7xl flex-col gap-2 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
      <p><span className="font-extrabold text-slate-700">MyTask</span> · Your focused personal workspace.</p>
      <p>Tasks are saved securely in this browser.</p>
    </div>
  </footer>;
}
