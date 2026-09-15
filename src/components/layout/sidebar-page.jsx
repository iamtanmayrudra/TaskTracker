import Link from 'next/link';

export default function SidebarPage({ eyebrow = 'MYTASK', title, description }) {
  return <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center"><section><p className="text-xs font-extrabold tracking-[.16em] text-indigo-600">{eyebrow}</p><h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{title}</h1><p className="mt-3 max-w-sm text-sm leading-6 text-slate-500">{description}</p><Link className="mt-7 inline-flex rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700" href="/dashboard">Back to dashboard</Link></section></main>;
}
