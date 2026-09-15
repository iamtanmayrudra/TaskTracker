import Link from 'next/link';

const clients = [
  { name: 'Acme Studio', contact: 'Design retainer', color: 'bg-indigo-100 text-indigo-700' },
  { name: 'Northstar Labs', contact: 'Product launch', color: 'bg-sky-100 text-sky-700' },
  { name: 'Bloom & Co.', contact: 'Content strategy', color: 'bg-fuchsia-100 text-fuchsia-700' },
];

export default function ClientsPage() {
  return <main className="min-h-screen bg-slate-50 p-5 sm:p-10"><section className="mx-auto max-w-3xl"><Link href="/" className="text-sm font-bold text-indigo-600 hover:text-indigo-800">← Back to dashboard</Link><div className="mt-7 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-extrabold tracking-[.16em] text-indigo-600">WORKSPACE</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">Clients</h1><p className="mt-2 text-sm text-slate-500">Keep an eye on the people and teams you support.</p></div><button className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700">+ Add client</button></div><div className="mt-7 grid gap-3">{clients.map((client) => <article key={client.name} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className={`grid h-11 w-11 place-items-center rounded-xl text-sm font-extrabold ${client.color}`}>{client.name.slice(0, 1)}</span><div className="min-w-0"><h2 className="font-extrabold text-slate-800">{client.name}</h2><p className="mt-1 text-sm text-slate-500">{client.contact}</p></div><span className="ml-auto rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Active</span></article>)}</div></section></main>;
}
