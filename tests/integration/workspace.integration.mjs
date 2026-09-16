import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { transaction, createUser } from '../../src/server/workspace/store.mjs';

test('production HTTP: auth, CSRF, projects, multipart versions, permissions, logout', { timeout: 120000 }, async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mytask-http-test-'));
  process.env.MYTASK_DATA_DIR = directory;
  const password = randomBytes(18).toString('hex');
  await transaction((db) => createUser(db, { name: 'Test administrator', email: 'admin@example.test', password }));
  const port = 3105;
  const origin = `http://localhost:${port}`;
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--port', String(port)], { cwd: process.cwd(), env: { ...process.env, NODE_ENV: 'production' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', (data) => { output += data; });
  child.stderr.on('data', (data) => { output += data; });
  let cookie = '';
  async function request(endpoint, input, options = {}) {
    const response = await fetch(`${origin}/api/workspace/${endpoint}`, { ...(input ? { method: 'POST', body: JSON.stringify(input) } : {}), ...options, headers: { Origin: origin, Cookie: cookie, ...(input ? { 'Content-Type': 'application/json' } : {}), ...options.headers }, redirect: 'manual' });
    return response;
  }
  async function action(name, input) {
    const response = await request('action', { action: name, ...input });
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    return body;
  }
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null) throw new Error(output);
      try { const response = await request('session'); if (response.status === 401) { ready = true; break; } } catch {}
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    assert.ok(ready, output);
    assert.equal((await request('snapshot')).status, 401);
    const dashboard = await fetch(`${origin}/dashboard`, { redirect: 'manual' });
    assert.equal(dashboard.status, 307);
    assert.equal((await request('setup', { name: 'Invalid', email: 'other@example.test', password })).status, 403);
    assert.equal((await request('login', { email: 'admin@example.test', password }, { headers: { Origin: 'https://untrusted.example' } })).status, 403);
    assert.equal((await request('login', { email: 'admin@example.test', password: 'bad' })).status, 401);
    const signedIn = await request('login', { email: 'admin@example.test', password });
    assert.equal(signedIn.status, 200);
    const setCookie = signedIn.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/i); assert.match(setCookie, /SameSite=lax/i);
    cookie = setCookie.split(';')[0];
    assert.equal((await fetch(`${origin}/dashboard`, { headers: { Cookie: cookie }, redirect: 'manual' })).status, 200);
    const project = await action('projects.create', { name: 'Integration project', clientName: 'Integration client', eta: '2026-12-31', currency: 'INR', budget: 10000 });
    await action('projects.update', { projectId: project.id, name: project.name, description: 'Updated scope', eta: '2027-01-15', currency: 'USD', budget: 20000, status: 'In Progress' });
    const avatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8ioAAAAASUVORK5CYII=';
    await action('users.profile', { name: 'Administrator profile', skills: 'Architecture, Node.js', avatar });
    const snapshot = await (await request('snapshot')).json();
    assert.equal(snapshot.user.avatar, avatar);
    assert.equal(snapshot.user.skills, 'Architecture, Node.js');
    assert.equal(snapshot.projects[0].status, 'In Progress');
    assert.equal(snapshot.projects[0].description, 'Updated scope');
    assert.equal(snapshot.projects[0].clientName, 'Integration client');
    assert.equal(snapshot.folders.length, 11);
    const folder = snapshot.folders.find((f) => f.area === 'requirements');
    const upload = new FormData(); upload.set('folderId', folder.id); upload.set('type', 'Requirements'); upload.set('file', new Blob(['first HTTP version']), 'requirements.txt');
    const uploadResponse = await request('upload', null, { method: 'POST', body: upload });
    assert.equal(uploadResponse.status, 200, await uploadResponse.clone().text());
    const document = await uploadResponse.json();
    const replacement = new FormData(); replacement.set('folderId', folder.id); replacement.set('documentId', document.id); replacement.set('file', new Blob(['second HTTP version']), 'requirements.txt');
    assert.equal((await request('upload', null, { method: 'POST', body: replacement })).status, 200);
    const download = await request(`download/${document.id}?version=1`);
    assert.equal(await download.text(), 'first HTTP version');
    assert.match(download.headers.get('content-disposition'), /^attachment/);
    await action('documents.archive', { documentId: document.id });
    await action('documents.restore', { documentId: document.id });
    await action('users.create', { name: 'Unassigned developer', email: 'dev@example.test', password, role: 'BACKEND_DEVELOPER' });
    const developerLogin = await request('login', { email: 'dev@example.test', password });
    const adminCookie = cookie;
    cookie = developerLogin.headers.get('set-cookie').split(';')[0];
    await action('users.profile', { name: 'Developer profile', skills: 'Node.js, PostgreSQL', avatar });
    assert.equal((await (await request('snapshot')).json()).user.avatar, avatar);
    assert.equal((await request('action', { action: 'projects.update', projectId: project.id })).status, 403);
    assert.equal((await request('action', { action: 'users.profile', userId: snapshot.user.id, name: 'Impersonated', skills: '' })).status, 403);
    assert.equal((await request('action', { action: 'projects.create', name: 'Forbidden', eta: '2026-12-01' })).status, 403);
    assert.equal((await request(`download/${document.id}`)).status, 403);
    assert.equal((await (await request('snapshot')).json()).projects.length, 0);
    const developerSnapshot = await (await request('snapshot')).json();
    const developerCookie = cookie;
    assert.equal((await request('action', { action: 'time.start', projectId: project.id, team: 'backend', note: 'Not assigned' })).status, 403);
    cookie = adminCookie;
    await action('projects.member', { projectId: project.id, userId: developerSnapshot.user.id, teams: ['backend', 'qa'], reportsToId: snapshot.user.id, eta: '2027-01-15', reason: 'Assigned by administrator' });
    const reporting = await (await request('snapshot')).json();
    assert.equal(reporting.projects[0].members.find((member) => member.userId === developerSnapshot.user.id).reportsToId, snapshot.user.id);
    cookie = developerCookie;
    const timer = await action('time.start', { projectId: project.id, team: 'backend', note: 'HTTP timer test' });
    assert.equal((await (await request('snapshot')).json()).timeEntries[0].id, timer.id);
    assert.equal((await request('action', { action: 'time.start', projectId: project.id, team: 'backend' })).status, 409);
    cookie = adminCookie;
    assert.equal((await (await request('snapshot')).json()).timeEntries[0].id, timer.id);
    cookie = developerCookie;
    const stopped = await action('time.stop', { entryId: timer.id });
    assert.ok(stopped.endedAt);
    cookie = adminCookie;
    const final = await (await request('snapshot')).json();
    assert.equal(final.documents[0].versions.length, 2);
    assert.equal(final.documents[0].versions[0].content, undefined);
    assert.ok(final.audit.some((a) => a.projectId === project.id && a.action === 'File restored'));
    assert.equal((await request('logout', {})).status, 200);
    assert.equal((await request('snapshot')).status, 401);
  } finally {
    if (child.exitCode === null) { child.kill(); await new Promise((resolve) => child.once('exit', resolve)); }
    assert.ok(path.resolve(directory).startsWith(path.join(os.tmpdir(), 'mytask-http-test-')));
    await rm(directory, { recursive: true, force: true });
  }
});
