# v3 implementation status

## Milestone 1 — Folder and document foundation

Implemented from the specification's first-priority folder system:

- Real login, first-administrator setup, password hashing, expiring server sessions, logout, and account deactivation.
- Seven organizational roles, project isolation, team scope, and current task-assignment checks on APIs as well as UI controls.
- Project creation by Super Admin, initial budget/currency and ETA, eleven automatic standard folders, and controlled custom subfolder names.
- Project membership with ETA and reason. SA assigns PM, PM assigns leads, TL assigns developers within its team, and QA Lead assigns QA Members. SA retains the override from section 27.
- Project manager replacement and membership removal revoke project access. Documents and historical attribution remain.
- Task attachment folders with assignee, team, task ID, and ETA. Reassignment updates every nested folder, audit history, and affected-user notifications.
- Uploads, document metadata, versions, historical downloads, comments, approval/status changes, same-project moves, recoverable archive/restore, and explicit folder read grants.
- Duplicate folder/document checks. Standard folders cannot be renamed; permanent folder/file deletion is deliberately not exposed.
- Search by filename, folder, description, and task ID; filtering by selected project/folder, status, document type, uploader, upload date, and version.
- Scoped activity feed with old/new values and immutable attribution. Notifications refresh every 15 seconds and on focus; server access checks update immediately.
- Unit/policy tests and production HTTP integration checks, using isolated test stores.

## Remaining folder-system scope

- Organization-level Teams, Shared Resources (Templates, Policies, SOPs, References), and organization Archive trees.
- Dedicated team/role search filters, folder moves and folder archive/restore, richer per-action permission grants, scoped personal/team report folders, and automatic document type detection.
- Live push notifications, acknowledged/unread notification state, paginated audit retrieval/export, and IP/session audit metadata.
- Database and object storage, streaming upload limits, large files/videos, backups, transactional distributed locking, account recovery/password changes, and broader production security/operational hardening.

## Next milestones from sections 8–29

1. Project task records and complete workflow: PM urgency/official stack, lead assignment, development review, QA testing, approval, bugs, retesting, and completion.
2. Mandatory task Query area, comments/attachments linked to task records, original/current ETA and approval of extensions, plus personal/team ordering independent of official urgency.
3. Project/team/profile technology stacks, editable budget controls for SA, detailed project configuration, and richer user/role lifecycle management.
4. Monthly role performance, ETA accuracy, QA/rework metrics, best-team comparison, and scoped charts/reports.
5. Full resource replacement workflows, push updates, and migration of any desired legacy personal tasks.

This milestone does not claim the entire v3 specification is complete. The previous browser-only personal dashboard remains in source; the authenticated dashboard now opens the project document workspace so the required folder foundation comes first.

## Interpretation of ambiguous rules

- Section 27 overrides earlier assignment matrices: PM cannot directly assign developers/QA members. SA can override.
- Only SA can create projects in this milestone (PM creation was optional).
- Standard project folder names are fixed for all roles. Lower roles create only permitted subfolders.
- Requirements/design/technical/release documents are readable by project members. Management/reports/archive require management authority or explicit grants. Cross-team implementation and QA folders require explicit read grants.
- A read grant includes download and comment, never upload/approval, and never bypasses project membership or task-assignment checks.
- Browser-only role selection and demo sign-in were removed; there is no seeded production administrator password.
