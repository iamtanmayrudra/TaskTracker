import { NextResponse } from 'next/server';
import { transaction, readStore, sessionUser, createUser, registrationOpen, login, logout, workspaceSnapshot, applyAction, downloadDocument, WorkspaceError, requireThat } from './store.mjs';



const COOKIE = 'mytask_session';
function response(body, status = 200) { return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } }); }
function failure(error) {
  if (error instanceof WorkspaceError) return response({ error: error.message }, error.status);
  console.error('Workspace request failed:', error);
  return response({ error: 'Unable to complete the request. Please try again.' }, 500);
}
function originCheck(request) {
  const origin = request.headers.get('origin');
  requireThat(origin && origin === new URL(request.url).origin, 'Request origin is not allowed.', 403);
}
async function jsonBody(request, limit = 20000) {
  requireThat(Number(request.headers.get('content-length') || 0) <= limit, 'Request is too large.', 413);
  const raw = await request.text();
  requireThat(Buffer.byteLength(raw) <= limit, 'Request is too large.', 413);
  try {
    const input = JSON.parse(raw);
    requireThat(input && typeof input === 'object' && !Array.isArray(input), 'Invalid request body.', 400);
    return input;
  } catch { throw new WorkspaceError('Invalid request body.', 400); }
}
export async function GET(request, context) {
  try {
    const { path } = await context.params;
    const route = path.join('/');
    if (route === 'session') {
      const db = await readStore();
      if (!db.users.length) return response({ setupRequired: true, setupAllowed: process.env.NODE_ENV !== 'production', registrationOpen: registrationOpen() });
      let user;
      try { user = sessionUser(db, request.cookies.get(COOKIE)?.value); }
      catch (error) { if (error instanceof WorkspaceError && error.status === 401) return response({ error: error.message, registrationOpen: registrationOpen() }, 401); throw error; }
      return response({ user: { id: user.id, name: user.name, role: user.role } });
    }
    if (route === 'snapshot') {
      const db = await readStore();
      return response(workspaceSnapshot(db, sessionUser(db, request.cookies.get(COOKIE)?.value)));
    }
    if (path[0] === 'download' && path.length === 2) {
      const file = await transaction((db) => downloadDocument(db, sessionUser(db, request.cookies.get(COOKIE)?.value), path[1], request.nextUrl.searchParams.get('version')));
      return new NextResponse(Buffer.from(file.content, 'base64'), { headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
    }
    return response({ error: 'Endpoint not found.' }, 404);
  } catch (error) { return failure(error); }
}
export async function POST(request, context) {
  try {
    originCheck(request);
    const { path } = await context.params;
    const route = path.join('/');
    if (route === 'login' || route === 'setup' || route === 'register') {
      const input = await jsonBody(request);
      if (route === 'setup') requireThat(process.env.NODE_ENV !== 'production', 'Use the server provisioning command to create the first administrator in production.', 403);
      const result = await transaction((db) => {
        if (route === 'setup') createUser(db, input);
        if (route === 'register') createUser(db, input, null, { selfRegister: true });
        return login(db, input.email, input.password);
      });
      if (result.error) return response({ error: result.error }, result.status);
      const output = response({ user: result.user });
      output.cookies.set(COOKIE, result.token, { httpOnly: true, sameSite: 'lax', secure: request.nextUrl.protocol === 'https:', path: '/', maxAge: 8 * 60 * 60 });
      return output;
    }
    if (route === 'logout') {
      await transaction((db) => logout(db, request.cookies.get(COOKIE)?.value));
      const output = response({ ok: true }); output.cookies.delete(COOKIE); return output;
    }
    // Authenticate before parsing document bodies; authorize again under the write lock.
    sessionUser(await readStore(), request.cookies.get(COOKIE)?.value);
    if (route === 'upload') {
      requireThat(Number(request.headers.get('content-length') || 0) <= 6 * 1024 * 1024, 'Upload a file up to 5 MB.', 413);
      const form = await request.formData();
      const file = form.get('file');
      requireThat(file && typeof file !== 'string' && file.size > 0 && file.size <= 5 * 1024 * 1024, 'Upload a nonempty file up to 5 MB.', 400);
      const input = { folderId: form.get('folderId'), documentId: form.get('documentId'), name: file.name, size: file.size, mime: file.type, content: Buffer.from(await file.arrayBuffer()).toString('base64'), type: form.get('type'), description: form.get('description') };
      return response(await transaction((db) => applyAction(db, sessionUser(db, request.cookies.get(COOKIE)?.value), 'documents.upload', input)));
    }
    if (route === 'action') {
      const { action, ...input } = await jsonBody(request, 200000);
      requireThat(typeof action === 'string', 'An action is required.', 400);
      return response(await transaction((db) => applyAction(db, sessionUser(db, request.cookies.get(COOKIE)?.value), action, input)));
    }
    return response({ error: 'Endpoint not found.' }, 404);
  } catch (error) { return failure(error); }
}
