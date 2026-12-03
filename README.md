# MyTask

A project workspace built with Next.js, React, and Tailwind CSS. The first implementation milestone follows [the v3 specification](docs/specifications/task_management_role_access_structure_v3.md): authenticated projects, scoped folders, document versions, and audit history.

## Run

See [source organization](docs/ARCHITECTURE.md) for the application, feature, server, test, and documentation layout.

```bash
npm install
npm run dev
```

Open the local address printed by Next.js (the existing workspace may use port 3001).

## First-time setup

In development, the home page offers first-time workspace setup when no users exist. Create your Super Admin with a password of at least 12 characters. Setup closes automatically after the first account is created.

1. Open **Users** and create accounts for project managers, team leads, developers, and QA.
2. **Create project**, supplying its ETA, budget, and currency. Eleven standard folders are generated.
3. Open **Members** and assign a Project Manager with an ETA and reason.
4. Project Managers assign Team Leads and QA Leads. Those leads assign their own team members.
5. Choose a folder to upload documents. Open a document's details for version history, downloads, comments, status changes, move, archive, or restore, according to your permissions.
6. Team Leads and QA Leads can create assigned task folders under `08_Task_Attachments`. Reassignment preserves all nested files, versions, and attribution while changing access immediately.

The Super Admin can override assignments. Project Managers cannot assign development or QA members directly. The updated authority matrix in section 27 takes precedence over the earlier matrix.

## Storage and authentication

- Server-side storage: `.mytask-data/workspace.json`, excluded from Git. `MYTASK_DATA_DIR` can point to another private directory.
- Passwords use salted scrypt hashes. Sessions are opaque, server-validated, expire after eight hours, and use HTTP-only, SameSite cookies (Secure on HTTPS).
- Every protected endpoint validates the current user, role, project membership, resource scope, and requested action. Mutations also validate request origin.
- Files are stored as base64 content inside the local store for atomic version/history updates. Maximum upload: 5 MB; maximum local store: 100 MB. Downloads are served as attachments, never executable inline content.
- Updates use a filesystem lock and atomic replacement. This is a single-machine foundation, not a distributed production database. Back up the data directory securely. A process crash during a write can leave `write.lock`; stop all app processes before manually removing a stale lock directory.
- The UI refreshes access and notifications every 15 seconds and on window focus. The API enforces assignment changes on the next request, without waiting for that refresh.
- The original personal LocalStorage task data is untouched. It has not been imported into the new project model.

## Deploying on Vercel

Vercel's filesystem is read-only and not shared between instances, so the local JSON store cannot hold sessions or data there. The app instead uses an Upstash Redis database (free tier) over its REST API whenever these variables are present:

1. In Vercel, open **Storage** (or **Marketplace**), add **Upstash Redis**, and connect it to the project. It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` (`UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` also work).
2. In **Settings → Environment Variables** add `MYTASK_ADMIN_NAME`, `MYTASK_ADMIN_EMAIL`, and `MYTASK_ADMIN_PASSWORD`.
3. Redeploy. The Super Admin is created on the first request, saved to Redis, and can sign in immediately.

Notes: the whole workspace, including uploaded files, is stored as one JSON value, so keep uploads small (Vercel request bodies are limited to about 4.5 MB and Upstash request size is limited by plan). Without Redis, Vercel falls back to `/tmp`, where sessions and data disappear between instances and cold starts. Set `MYTASK_REDIS_KEY` to change the storage key if you share a database between apps.

## Production administrator provisioning

Public first-user setup is disabled in production. Provide `MYTASK_ADMIN_NAME`, `MYTASK_ADMIN_EMAIL`, and `MYTASK_ADMIN_PASSWORD` through your server environment, then run:

```bash
npm run admin:create
npm run build
npm start
```

Alternatively, on a host that starts with an empty store (for example a fresh deployment), set `MYTASK_ADMIN_NAME`, `MYTASK_ADMIN_EMAIL`, and `MYTASK_ADMIN_PASSWORD` in the host's environment settings. While the workspace has no users, that Super Admin is created automatically on the first request, so you can sign in without running the command. The password is not subject to the 12-character form rule here, but use a strong one on any public site. Never commit it to the repository.

Provisioning works only for an empty workspace. Remove the password environment variable afterward. Use HTTPS and private persistent storage for deployment; database/object-storage migration, account recovery, and production hardening remain follow-up work.

## Verification

```bash
npm test
npm run build
npm run test:integration
```

The integration test launches an isolated production server on port 3105 and uses a temporary data directory. It does not create accounts or documents in your workspace. Development writes to `.next-dev`, while production builds use `.next`.

See [implementation status](docs/IMPLEMENTATION_STATUS.md) for delivered and pending specification sections.
