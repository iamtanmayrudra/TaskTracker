import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Workspace from '@/features/workspace/components/workspace';
import { readStore, sessionUser } from '@/server/workspace/store.mjs';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const cookieStore = await cookies();
  try { sessionUser(await readStore(), cookieStore.get('mytask_session')?.value); }
  catch (error) { if (error.status === 401) redirect('/'); throw error; }
  return <Workspace />;
}
