# Source organization

```text
src/
├── app/                       Next.js App Router entry points
│   ├── page.jsx               Login / initial setup
│   ├── dashboard/page.jsx     Authenticated workspace
│   ├── api/workspace/         Thin API route entry point
│   ├── (legacy)/              Existing secondary pages, with unchanged URLs
│   ├── layout.jsx             Shared document layout
│   └── globals.css            Global styles
├── components/
│   └── layout/                Layout components shared across pages
├── features/
│   ├── auth/components/       Login UI
│   ├── workspace/
│   │   ├── components/        Project/document workspace UI
│   │   └── domain/            Role definitions and pure authorization policy
│   └── personal-tasks/
│       └── components/        Preserved original personal task dashboard
└── server/
    └── workspace/
        ├── http.js            Next.js request/response and cookie handling
        └── store.mjs          Persistence, authentication, and business actions

scripts/                       Administrator provisioning
tests/
├── unit/                      Policy, business rules, persistence tests
└── integration/               Production HTTP integration tests
docs/
├── specifications/            Original business specifications
├── IMPLEMENTATION_STATUS.md   Delivered scope and pending work
└── ARCHITECTURE.md            This guide
legacy/static/assets/          Preserved vanilla JS/CSS prototype assets
```

## Conventions

- Use `@/` for imports from `src` in Next.js application code.
- Keep route entry points small. Feature UI belongs in `features`; server operations belong in `server`.
- Server code must not be imported by client components. Pure domain policy has no filesystem, HTTP, or React dependencies.
- Scripts and Node tests use relative `.mjs` imports so they run without a Next.js alias loader.
- Route groups such as `(legacy)` do not appear in public URLs. The old `pages` router and its duplicate `_app` wrapper have been replaced by the common App Router layout.
- Historical personal task components and static assets are retained for later migration. Static prototype assets are not part of the active application.
- Runtime data remains in `.mytask-data` (or `MYTASK_DATA_DIR`). Development/build output remains in `.next-dev` / `.next`. These are generated directories and excluded from version control.
- The business document-folder hierarchy is separate from this source-code organization and is unchanged by this refactor.
