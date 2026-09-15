# 1. Professional Folder & Document Management System

The application should first establish a structured Folder Management System before implementing the rest of the project and task workflow.

The folder system should reflect the real business hierarchy and must support role-based access, project isolation, document versioning, task-level attachments, QA evidence, and audit history.

## 1.1 Main Folder Hierarchy

Recommended structure:

```text
Organization
│
├── Projects
│   ├── Project A
│   │   ├── 01_Project_Management
│   │   ├── 02_Requirements
│   │   ├── 03_Design_UI_UX
│   │   ├── 04_Technical_Documentation
│   │   ├── 05_Backend
│   │   ├── 06_Frontend
│   │   ├── 07_QA_Testing
│   │   ├── 08_Task_Attachments
│   │   ├── 09_Reports
│   │   ├── 10_Releases
│   │   └── 11_Archive
│   │
│   └── Project B
│       └── Same Structure
│
├── Teams
│   ├── Backend Team
│   ├── Frontend Team
│   └── QA Team
│
├── Shared Resources
│   ├── Templates
│   ├── Policies
│   ├── SOPs
│   └── Common References
│
└── Archive
```

## 1.2 Project Folder Structure

Each project should automatically receive a standard professional folder structure when it is created.

### 01_Project_Management

Contains:
- Project Charter
- Scope of Work
- Budget files
- Milestones
- Project Timeline
- PM Notes
- Meeting Notes
- Stakeholder documents

Access:
- Super Admin: Full access
- Project Manager: Full project access
- Team Leads / QA Lead: Read access where required
- Developers / QA Members: No access unless explicitly granted

### 02_Requirements

Contains:
- Business Requirements
- Functional Requirements
- User Stories
- Acceptance Criteria
- Change Requests
- Client Requirements

Access:
- Super Admin: Full
- Project Manager: Full
- Team Lead / QA Lead: Read / Comment
- Developer / QA: Read as required

### 03_Design_UI_UX

Contains:
- Wireframes
- Figma exports
- Design specifications
- UI assets
- UX notes
- Approved screenshots

Access:
- PM: Full
- Frontend TL / Developers: Read / Upload where allowed
- QA: Read for validation

### 04_Technical_Documentation

Contains:
- System Architecture
- API Documentation
- Database Schema
- Integration Documentation
- Environment Setup
- Deployment Guides
- Technical Decisions

Access:
- PM: Full
- TL: Full within project
- Developers: Read / Upload technical docs
- QA: Read relevant technical docs

### 05_Backend

Contains:
- Backend specifications
- API references
- Backend task files
- Logs
- Technical notes
- Integration files

Access:
- Backend TL: Manage
- Backend Developers: Read / Upload within assigned scope
- PM: Full visibility
- QA: Read where required

### 06_Frontend

Contains:
- Frontend specifications
- Component notes
- UI implementation references
- Browser compatibility evidence
- Frontend task files

Access:
- Frontend TL: Manage
- Frontend Developers: Read / Upload within assigned scope
- PM: Full visibility
- QA: Read where required

### 07_QA_Testing

Contains:
- Test Plans
- Test Cases
- Regression Reports
- Bug Evidence
- Screenshots
- Videos
- Browser / Device Results
- QA Sign-off

Access:
- QA Lead: Manage
- QA Members: Read / Upload
- PM: Full visibility
- TL / Developers: Read assigned bug evidence

### 08_Task_Attachments

Each task should have its own subfolder.

Example:

```text
08_Task_Attachments
├── TASK-001_Login_API
├── TASK-002_Dashboard_UI
└── TASK-003_Safari_Bug_Fix
```

Each task folder can contain:
- Task requirement
- Screenshots
- Query attachments
- Developer evidence
- QA evidence
- Review notes
- Final output

Task folder access must follow task assignment and project permissions.

### 09_Reports

Contains:
- Monthly performance reports
- Project progress reports
- Team performance
- ETA reports
- Budget reports
- Delivery reports

Access:
- Super Admin: Full
- PM: Project-level reports
- TL / QA Lead: Team-level reports
- Developers / QA Members: Own performance only

### 10_Releases

Contains:
- Release notes
- Build references
- Deployment evidence
- Version history
- Rollback notes
- Production sign-off

### 11_Archive

Contains:
- Old versions
- Completed task evidence
- Deprecated documents
- Replaced files
- Closed project material

Archived data must remain searchable and auditable.

## 1.3 Folder Creation Rules

- A standard project folder tree should be generated automatically when a project is created.
- Only authorized roles can create top-level project folders.
- Lower roles can create subfolders only inside their permitted area.
- Folder names should follow a controlled naming convention.
- Duplicate folder names at the same level should be prevented where appropriate.
- Deleted files should move to a recoverable archive/trash state instead of permanent deletion.
- Important folders must not be removable by lower-level roles.

## 1.4 File & Document Versioning

Every uploaded project document should support version control.

Recommended metadata:

```text
File ID
Project ID
Folder ID
Task ID (optional)
File Name
Document Type
Version
Uploaded By
Uploaded At
Updated By
Updated At
Access Level
Status
Description
```

Recommended document statuses:

```text
Draft
Under Review
Approved
Rejected
Superseded
Archived
```

When a file is replaced, the previous version should remain available in version history.

## 1.5 Role-Based Folder Permissions

Folder access should use both role and project scope.

Recommended permissions:

```text
View
Upload
Create Folder
Rename
Move
Download
Comment
Approve
Archive
Delete
Manage Permissions
```

Example:

| Role | Project Root | Team Folder | Task Folder | Reports | Budget Docs |
|---|---|---|---|---|---|
| Super Admin | Full | Full | Full | Full | Full |
| Project Manager | Assigned Project Full | Full | Full | Project Scope | View |
| Team Lead | Limited | Own Team Full | Assigned Tasks | Team Scope | No |
| QA Lead | Limited | QA Full | QA Tasks | QA Scope | No |
| Developer | No Root Management | Own Team Read | Assigned Tasks | Own | No |
| QA Member | No Root Management | QA Read | Assigned QA Tasks | Own | No |

## 1.6 Search & Filtering

The folder system should support search and filtering by:

- Project
- Folder
- File name
- Task ID
- User
- Uploaded date
- Document type
- Version
- Status
- Team
- Role

## 1.7 Audit Trail

Every file and folder action must be logged.

Track:

- Folder created
- Folder renamed
- File uploaded
- File replaced
- File moved
- File archived
- File restored
- Permission changed
- File downloaded
- File approved/rejected

Each audit event should include:

```text
User
Role
Project
Folder/File
Action
Timestamp
Old Value
New Value
```

## 1.8 Real-Time Access Update

When a user is reassigned:

- New assignee immediately gets access to relevant folders and task files.
- Previous assignee immediately loses edit access according to policy.
- Historical actions remain visible in the audit log.
- Files created by the previous assignee must remain in the project.
- Reassignment must never transfer ownership by deleting historical attribution.

## 1.9 Folder Management Business Rule

The folder system is not only a file-storage feature. It is part of the project-control system.

It must enforce:

```text
Organization
   ↓
Project
   ↓
Team
   ↓
Task
   ↓
Document / Evidence
```

Access must always follow:

```text
Role + Project Membership + Team Membership + Task Assignment
```

This Folder Management System should be implemented first because project documents, task attachments, QA evidence, reports, and reassignment history all depend on it.

---

# Task Management Role & Access Control Structure

## 1. Role Hierarchy

The application will follow this organizational hierarchy:

```text
Super Admin
   ↓
Project Manager
   ↓
Team Lead / QA Lead
   ↓
Backend Developer / Frontend Developer / QA Member
```

The core access rule is:

> A higher-level role can view and manage activities of lower-level roles within its authorized scope.  
> A lower-level role must not access administrative functions, management controls, or private data belonging to higher-level roles.

---

## 2. Roles

### 2.1 Super Admin

The Super Admin has complete system-level access.

#### Permissions

- Create, edit, deactivate, and manage all users.
- Create and manage projects.
- Assign Project Managers.
- Assign Team Leads and QA Leads.
- View all projects.
- View all tasks, bugs, comments, activity logs, reports, and QA results.
- View activities of Project Managers, Team Leads, Developers, QA Leads, and QA Members.
- Change any project or task assignment.
- Change project configuration.
- Manage system settings.
- Manage roles and permissions.
- View audit logs.
- Override task status where required.
- Access project-level and organization-level reports.

#### Restrictions

None, except actions protected by system security policies.

---

## 2.2 Project Manager

Project Managers control the projects assigned to them.

#### Permissions

- View assigned projects.
- Create and manage tasks within assigned projects.
- Create milestones, sprints, priorities, deadlines, and project workflows.
- Assign tasks to Team Leads, QA Leads, Developers, and QA Members within the project.
- View activities of all lower-level team members assigned to their projects.
- View task progress.
- View development progress.
- View QA status.
- View bugs and issues.
- Approve or reject project-level work where required.
- View project reports and team performance.
- Add project comments and instructions.
- Manage project members within permitted scope.

#### Restrictions

Project Managers cannot:

- Access Super Admin settings.
- Create or modify Super Admin accounts.
- Change global application permissions.
- View projects that are not assigned to them unless explicitly granted access.
- Modify another Project Manager's permissions.
- Access organization-wide administrative settings.

---

## 2.3 Team Lead

Team Leads supervise development work assigned to their team.

Examples:

- Backend Team Lead
- Frontend Team Lead
- Full-Stack Team Lead

#### Permissions

- View assigned projects.
- View tasks assigned to their team.
- Create subtasks for assigned work.
- Assign or reassign tasks to Developers within their team.
- Review developer progress.
- Review developer comments and activity.
- Update technical task status.
- Set development priorities within assigned scope.
- Review code-related task completion.
- Return tasks to Developers for changes.
- Send completed tasks to QA.
- View bugs related to their team's work.
- Comment on project tasks.

#### Restrictions

Team Leads cannot:

- Access Super Admin controls.
- Access Project Manager administration options.
- Modify Project Manager permissions.
- Access projects not assigned to them.
- Manage QA Lead permissions.
- Change organization-level settings.
- View private management information unless granted access.

---

## 2.4 QA Lead

The QA Lead controls QA activities for assigned projects.

#### Permissions

- View assigned projects.
- View development tasks ready for QA.
- Create test cases.
- Create and manage bug reports.
- Assign QA tasks to QA Members.
- Review QA Member activities.
- Approve or reject QA results.
- Reopen failed tasks.
- Change QA status.
- Send failed tasks back to the appropriate development team.
- Mark tasks as QA Passed.
- View testing reports.
- View bugs, screenshots, attachments, and testing evidence.
- Comment on project tasks.

#### Restrictions

QA Leads cannot:

- Access Super Admin settings.
- Access Project Manager administration options.
- Change Project Manager permissions.
- Manage Team Leads.
- Assign development work outside QA authority unless explicitly permitted.
- Access unrelated projects.

---

## 2.5 Backend Developer

Backend Developers work only within tasks/projects assigned to them.

#### Permissions

- View assigned projects where membership is granted.
- View assigned backend tasks.
- Update their task status.
- Add comments.
- Add technical notes.
- Upload attachments.
- Submit completed work.
- View bugs assigned to them.
- Respond to QA feedback.
- Mark development work as ready for review or QA.
- View relevant project documentation.

#### Restrictions

Backend Developers cannot:

- Access Super Admin options.
- Access Project Manager controls.
- Access Team Lead management options.
- Access QA Lead management controls.
- Manage users.
- Assign roles.
- View unrelated projects.
- Modify tasks belonging to other developers unless granted permission.
- Approve their own QA result.
- Modify project settings.

---

## 2.6 Frontend Developer

Frontend Developers have the same permission level as Backend Developers, but their scope is frontend-related work.

#### Permissions

- View assigned frontend tasks.
- Update task progress.
- Add comments.
- Upload screenshots or files.
- Submit work for review.
- Respond to QA feedback.
- View bugs assigned to them.
- Mark work as ready for QA.
- View required project documentation.

#### Restrictions

Frontend Developers cannot:

- Access higher-role controls.
- Manage users.
- Modify project administration.
- View unrelated projects.
- Assign roles.
- Access private management reports.
- Approve their own QA result.

---

## 2.7 QA Member

QA Members execute testing activities assigned by the QA Lead.

#### Permissions

- View assigned QA tasks.
- Execute test cases.
- Create bug reports.
- Upload screenshots, videos, logs, and evidence.
- Mark tests as Pass / Fail / Blocked.
- Add QA comments.
- Retest fixed bugs.
- Update assigned QA tasks.

#### Restrictions

QA Members cannot:

- Access Super Admin controls.
- Access Project Manager controls.
- Manage Team Leads.
- Manage Developers.
- Change project settings.
- Assign roles.
- Approve final QA if QA Lead approval is required.
- View unrelated projects.

---

# 4. Permission Matrix

| Feature | Super Admin | Project Manager | Team Lead | QA Lead | Developer | QA Member |
|---|---|---|---|---|---|---|
| Manage All Users | Yes | No | No | No | No | No |
| Manage Roles | Yes | No | No | No | No | No |
| Create Projects | Yes | Optional | No | No | No | No |
| View All Projects | Yes | No | No | No | No | No |
| View Assigned Projects | Yes | Yes | Yes | Yes | Yes | Yes |
| Assign Project Manager | Yes | No | No | No | No | No |
| Assign Team Lead | Yes | Yes | No | No | No | No |
| Assign QA Lead | Yes | Yes | No | No | No | No |
| Assign Developer Tasks | Yes | Yes | Yes | No | No | No |
| Assign QA Tasks | Yes | Yes | Optional | Yes | No | No |
| View Lower-Level Activity | Yes | Yes | Yes | Yes | No | No |
| Manage Project Settings | Yes | Yes | No | No | No | No |
| Update Own Tasks | Yes | Yes | Yes | Yes | Yes | Yes |
| Create Bugs | Yes | Yes | Yes | Yes | Optional | Yes |
| Approve Development Work | Yes | Yes | Yes | No | No | No |
| Approve QA | Yes | Yes | No | Yes | No | No |
| View Audit Logs | Yes | Project Scope | Team Scope | QA Scope | Own Activity | Own Activity |
| Access Higher-Level Controls | Yes | No | No | No | No | No |

---

# 5. Access Control Principle

Use Role-Based Access Control (RBAC) combined with project-level scoping.

A user's permissions should depend on:

```text
Permission = Role + Project Membership + Assigned Responsibility
```

For example:

```text
Project Manager
    can manage
        ↓
Team Lead / QA Lead
    can manage
        ↓
Developer / QA Member
```

But:

```text
Developer
    CANNOT manage or access
        ↑
Team Lead
        ↑
Project Manager
        ↑
Super Admin
```

Higher roles may inspect lower-role activity, but lower roles must never automatically inherit access to higher-level dashboards or controls.

---

# 6. Project-Level Isolation

Users should only see projects they are authorized to access.

Example:

```text
Project A
├── PM-A
├── Backend TL
│   ├── Backend Dev 1
│   └── Backend Dev 2
├── Frontend TL
│   ├── Frontend Dev 1
│   └── Frontend Dev 2
└── QA Lead
    ├── QA 1
    └── QA 2
```

A developer from Project B should not automatically see Project A.

Super Admin is the only role with default access to every project.

---

# 7. Recommended Backend Permission Model

Each user should have:

```json
{
  "user_id": "USER_ID",
  "role": "TEAM_LEAD",
  "project_ids": ["PROJECT_001"],
  "team_ids": ["BACKEND_TEAM"],
  "permissions": []
}
```

Recommended roles:

```text
SUPER_ADMIN
PROJECT_MANAGER
TEAM_LEAD
QA_LEAD
BACKEND_DEVELOPER
FRONTEND_DEVELOPER
QA_MEMBER
```

Do not rely only on frontend UI hiding.

Every protected API endpoint must validate:

1. User authentication.
2. User role.
3. Project membership.
4. Resource ownership/scope.
5. Required action permission.

---

# 8. Task Visibility Rules

### Super Admin

Can view every task.

### Project Manager

Can view every task within assigned projects.

### Team Lead

Can view:

- Tasks assigned to their team.
- Tasks assigned to Developers under their supervision.
- Relevant QA feedback.

### QA Lead

Can view:

- Tasks entering QA.
- QA tasks.
- Bugs and retesting activities.
- QA Member activities.

### Developer

Can primarily view:

- Tasks assigned directly to them.
- Project information required to complete those tasks.
- Relevant bug reports and comments.

### QA Member

Can primarily view:

- Assigned testing work.
- Test cases.
- Relevant development output.
- Bugs related to their assigned testing.

---

# 9. Recommended Task Workflow

```text
Project Manager
      ↓
Team Lead
      ↓
Developer
      ↓
Code / Work Completed
      ↓
Team Lead Review
      ↓
QA Lead
      ↓
QA Member Testing
      ↓
Pass / Fail
```

If failed:

```text
QA Member
    ↓
QA Lead
    ↓
Team Lead
    ↓
Developer
    ↓
Fix
    ↓
Retest
```

If passed:

```text
QA Member
    ↓
QA Lead Approval
    ↓
Project Manager / Completed
```

---

# 10. Activity Tracking

The system should record important actions in an audit/activity log.

Recommended events:

- User created.
- Role changed.
- Project assignment changed.
- Task created.
- Task assigned.
- Task reassigned.
- Status changed.
- Priority changed.
- Deadline changed.
- Comment added.
- File uploaded.
- Bug created.
- QA passed.
- QA failed.
- Task reopened.
- Task approved.
- Project completed.

Recommended audit fields:

```text
Activity ID
User ID
User Role
Project ID
Task ID
Action
Old Value
New Value
Timestamp
IP / Session Metadata
```

Super Admin should have access to the full audit history.

Project Managers should only see audit information related to their projects.

---

# 11. Security Rule

Frontend menus should be role-based, but frontend restrictions are not sufficient for security.

Example:

A Developer should not see:

```text
User Management
Role Management
Project Manager Controls
System Settings
Organization Reports
```

However, even if the Developer manually calls an API such as:

```http
DELETE /api/users/123
```

the backend must reject the request with:

```http
403 Forbidden
```

Therefore, authorization must always be enforced on the backend.

---

# 12. Recommended Sidebar by Role

### Super Admin

```text
Dashboard
Projects
Project Managers
Team Leads
QA Leads
Developers
QA Members
Users
Reports
Audit Logs
Roles & Permissions
System Settings
```

### Project Manager

```text
Dashboard
My Projects
Tasks
Teams
Team Leads
QA
Bugs
Reports
Activity
```

### Team Lead

```text
Dashboard
My Projects
Team Tasks
Developers
Code Review
QA Feedback
Bugs
Activity
```

### QA Lead

```text
Dashboard
QA Dashboard
Test Cases
QA Members
Bugs
Retesting
QA Reports
Activity
```

### Developer

```text
Dashboard
My Tasks
My Bugs
Project Documents
Comments
My Activity
```

### QA Member

```text
Dashboard
My QA Tasks
Test Cases
Bugs
Retesting
My Activity
```

---

# 13. Final Hierarchy

```text
                         SUPER ADMIN
                              │
                 ┌────────────┴────────────┐
                 │                         │
          PROJECT MANAGER          PROJECT MANAGER
                 │
        ┌────────┴─────────┐
        │                  │
    TEAM LEAD           QA LEAD
        │                  │
   ┌────┴────┐         ┌───┴────┐
   │         │         │        │
Backend   Frontend    QA       QA
Developer Developer  Member   Member
```

This hierarchy should be used as the foundation for RBAC, project visibility, dashboards, task assignment, QA workflows, and API authorization throughout the task management application.

---

# 14. ETA Management

Every actionable project, task, review, QA activity, or approval must have an ETA.

- Every assigned role must provide an ETA.
- Higher authorized roles can extend or revise the ETA of lower-level roles.
- ETA changes must be logged with reason, changed by, and changed at.
- Developers and QA Members can propose/update their own ETA, but higher roles retain control over extensions.

Recommended fields: Original ETA, Current ETA, ETA Set By, ETA Updated By, Extension Reason, Updated At.

# 15. Monthly Performance Charts

Monthly performance charts are required for every operational role except Super Admin.

Track:
- Tasks assigned/completed
- On-time completion
- Overdue tasks
- ETA accuracy
- Average completion time
- Reopened tasks
- QA pass rate
- Bug/rework rate
- Priority task completion

Super Admin can compare Project Managers, Team Leads, QA Leads, Developers, QA Members, and whole teams.

# 16. Project Assignment Authority

Only Super Admin can assign a Project to a Project Manager.

```text
Super Admin → Project Manager
```

Project Managers cannot self-assign projects.

# 17. Project / Task Urgency and Stack

Only the Project Manager can define official Project and Task urgency and the official execution stack.

Recommended levels:

```text
Critical
Urgent
High
Medium
Low
Backlog
```

Recommended stack:

```text
P0 - Immediate
P1 - High
P2 - Normal
P3 - Low
Backlog
```

Team Leads may organize work within the PM-defined priority framework but cannot change the official urgency.

# 18. Task Assignment Authority

Only Team Leads can assign development tasks to Developers in their team.

```text
Project Manager → Team Lead → Developer
```

Only QA Leads can assign QA tasks to QA Members.

```text
Project / QA Workflow → QA Lead → QA Member
```

# 19. Task Query Box

Every task must have a dedicated Query / Question box.

Recommended fields:
- Query ID
- Task ID
- Raised By
- Assigned To
- Question
- Status
- Priority
- Created At
- Answered At
- Answer
- Attachment

Statuses: Open, Waiting for Response, Answered, Resolved, Reopened.

Queries remain attached to the task even if the assignee changes.

# 20. Drag-and-Drop Task Ordering

Every role with a task list can drag and reorder tasks by working priority.

Rules:
- PM can reorder project/task views.
- TL can reorder team tasks.
- QA Lead can reorder QA work.
- Developers and QA Members can reorder their own work.
- Personal sorting must not overwrite official PM urgency.

Recommended fields:

```text
official_priority
team_sort_order
personal_sort_order
```

# 21. Profile / Team Stack

Every role except Super Admin can maintain a relevant stack.

## Project Manager
Can define the required Project Team Stack.

## Team Lead
Can define and maintain the Team Stack.

## Developer / QA
Can maintain their own Profile Stack showing technologies and skills they can work with.

Examples:
- React
- Next.js
- TypeScript
- Python
- FastAPI
- PostgreSQL
- Docker
- Playwright
- API Testing
- Manual Testing

This can later support resource matching, team building, task recommendations, and skill-gap analysis.

# 22. Best-Performing Team Dashboard

Super Admin can view best-performing teams through monthly charts.

Recommended metrics:
- Completion rate
- On-time delivery
- ETA accuracy
- Average completion time
- QA pass rate
- Rework rate
- Overdue tasks
- Critical task completion
- Bug reopen rate

# 23. Project Budget

Only Super Admin can add or modify the official Project Budget unless a separate financial permission is later introduced.

Recommended fields:
- Project Budget
- Currency
- Approved Budget
- Spent Amount
- Remaining Budget
- Notes
- Created By
- Updated By

# 24. Project Documentation

Project documentation can be uploaded into the portal.

Supported examples:
- Requirements
- Scope of Work
- Architecture
- API Documentation
- UI/UX files
- Database Schema
- Meeting Notes
- Test Plans
- Release Notes
- Client documents

Recommended metadata:
- Document Name
- Project
- Category
- Version
- Uploaded By
- Uploaded At
- Updated At
- Access Level
- Description

Access must follow project and role permissions.

# 25. Real-Time Resource Reassignment

Higher management can replace lower-level resources at any time within their authority.

```text
Super Admin → can change Project Manager
Project Manager → can change Team Lead / QA Lead
Team Lead → can change Developer
QA Lead → can change QA Member
```

When reassigned:
- New member immediately receives relevant access.
- Old member loses or reduces access according to policy.
- Current task/project context transfers to the new assignee.
- Assignment history remains in the audit log.

For a task reassignment, the new assignee must receive:
- Task details
- Existing comments
- Queries
- Attachments
- Current status
- ETA
- Relevant activity history

# 26. Real-Time Reassignment Notifications

Affected users receive immediate portal notifications whenever assignments change.

Examples:
- You have been assigned to Project A as Project Manager.
- You are now the Team Lead for Backend.
- Task #105 has been reassigned to you.
- Developer A has been replaced by Developer B.
- Your assignment to Task #105 has ended.

Notification data should include:
- Project
- Task
- Previous Assignee
- New Assignee
- Changed By
- Changed At
- Reason / Note

Delivery options:
- In-app notification
- Dashboard alert
- Activity feed
- Optional email/push

# 27. Updated Authority Matrix

| Action | Super Admin | Project Manager | Team Lead | QA Lead | Developer | QA Member |
|---|---|---|---|---|---|---|
| Assign Project to PM | Yes | No | No | No | No | No |
| Change Project Manager | Yes | No | No | No | No | No |
| Define Official Urgency | Override | Yes | No | No | No | No |
| Assign Team Lead | Override | Yes | No | No | No | No |
| Change Team Lead | Override | Yes | No | No | No | No |
| Assign Developer | Override | No | Yes | No | No | No |
| Change Developer | Override | No | Yes | No | No | No |
| Assign QA Member | Override | No | No | Yes | No | No |
| Change QA Member | Override | No | No | Yes | No | No |
| Set Own ETA | N/A | Yes | Yes | Yes | Yes | Yes |
| Extend Lower-Role ETA | Yes | Yes | Yes | Yes | No | No |
| Use Query Box | Yes | Yes | Yes | Yes | Yes | Yes |
| Drag/Reorder Own Tasks | Optional | Yes | Yes | Yes | Yes | Yes |
| Define Stack | No | Project Stack | Team Stack | QA Team Stack | Own Stack | Own Stack |
| View Monthly Performance | Yes | Project Scope | Team Scope | QA Scope | Own | Own |
| View Best Team Chart | Yes | Optional Project Scope | No | No | No | No |
| Set Project Budget | Yes | No | No | No | No | No |
| Upload Project Docs | Yes | Yes | Limited | Limited | Limited | Limited |

# 28. Updated Operating Flow

```text
Super Admin
   ├── Creates Project
   ├── Adds Budget
   ├── Uploads high-level documentation
   └── Assigns Project Manager
             ↓
Project Manager
   ├── Defines urgency / official stack
   ├── Defines project team requirements
   ├── Manages project-level ETA
   └── Selects Team Lead / QA Lead
             ↓
Team Lead / QA Lead
   ├── Defines team stack
   ├── Assigns team members
   ├── Manages lower-level ETA
   └── Reorders team workload
             ↓
Developer / QA Member
   ├── Maintains personal skill stack
   ├── Works assigned tasks
   ├── Updates ETA
   ├── Reorders own task list
   ├── Raises task queries
   └── Submits work / QA result
```

# 29. Final Business Rules

1. Only Super Admin assigns Projects to Project Managers.
2. Only Project Managers define official project/task urgency and execution priority.
3. Only Team Leads assign development tasks to Developers.
4. Only QA Leads assign QA tasks to QA Members.
5. Every assignment must have an ETA.
6. Higher authorized roles can extend lower-role ETAs.
7. Every task contains a Query area.
8. Task lists support drag-and-drop ordering.
9. Personal ordering must not overwrite official PM priority.
10. Every operational role except Super Admin has monthly performance tracking.
11. Super Admin can compare best-performing teams.
12. Super Admin manages Project Budget.
13. Project Documentation is uploadable and permission-controlled.
14. PM, TL, QA Lead, Developer, and QA Member profiles can contain relevant stacks.
15. Authorized higher management can replace lower-level resources in real time.
16. Reassignment must immediately update permissions, ownership, dashboards, and notifications.
17. Assignment history must never be deleted and remains auditable.
