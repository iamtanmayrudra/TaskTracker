# Personal Todo Task Manager – Master Development Prompt

## 1. Project Overview

Create a fresh, modern, responsive **Personal Todo & Task Management Web Application** for managing my own daily work, priorities, deadlines, and completed tasks.

The application should be simple enough for personal use but structured professionally so more features can be added later.

### Project Name

**MyTask**

### Main Purpose

The application should allow me to:

- Create tasks
- Edit tasks
- Delete tasks
- Mark tasks as completed
- Set priorities
- Set due dates
- Organize tasks by category
- Search tasks
- Filter tasks
- Track daily work
- View completed work
- See overdue tasks
- Store tasks locally in the browser

---

## 2. Technology Stack

Use only:

- HTML5
- Tailwind CSS
- Vanilla JavaScript
- Browser LocalStorage

Do not use:

- React
- Vue
- Angular
- Next.js
- Node.js backend
- Database
- jQuery
- Bootstrap

The project should run directly in the browser.

---

## 3. Project Architecture

Create a clean modular project structure.

```text
mytask/
│
├── index.html
├── pages/
│   ├── today.html
│   ├── upcoming.html
│   ├── completed.html
│   └── settings.html
│
├── assets/
│   ├── css/
│   │   └── style.css
│   │
│   ├── js/
│   │   ├── app.js
│   │   ├── tasks.js
│   │   ├── storage.js
│   │   ├── filters.js
│   │   └── ui.js
│   │
│   └── icons/
│
└── README.md
```

Keep JavaScript responsibilities separated instead of placing all logic inside one file.

---

## 4. Main Application Layout

Build the application using a dashboard layout.

### Desktop

```text
-------------------------------------------------------
| Sidebar | Header                                    |
|         |-------------------------------------------|
|         | Dashboard Statistics                      |
|         |-------------------------------------------|
|         | Toolbar                                   |
|         | Search / Filter / Add Task                |
|         |-------------------------------------------|
|         |                                           |
|         | Task List                                 |
|         |                                           |
|         |                                           |
-------------------------------------------------------
```

### Mobile

The sidebar should collapse into a mobile navigation menu.

The interface must be fully responsive.

---

## 5. Sidebar Navigation

Create a left sidebar containing:

### Main

- Dashboard
- Today
- Upcoming
- All Tasks
- Completed

### Categories

- Personal
- Work
- Important

Allow category colors or small indicators.

### Bottom Navigation

- Settings

Highlight the currently selected page.

---

## 6. Top Header

The header should contain:

### Left Side

Page title.

Example:

```text
My Tasks
```

Below it display the current date.

Example:

```text
Wednesday, September 9
```

### Right Side

Include:

- Search icon
- Add Task button

Example:

```text
+ Add Task
```

---

## 7. Dashboard Summary Cards

At the top of the dashboard create four summary cards.

### Card 1
Total Tasks

### Card 2
Tasks Today

### Card 3
Completed

### Card 4
Overdue

Example:

```text
Total Tasks       24
Today              7
Completed          12
Overdue             3
```

These values must update automatically when task data changes.

---

## 8. Task Data Structure

Use the following JavaScript data model.

```javascript
{
    id: "unique-task-id",
    title: "Finish homepage design",
    description: "Complete responsive homepage layout",
    category: "Work",
    priority: "High",
    dueDate: "2026-09-12",
    dueTime: "18:00",
    completed: false,
    createdAt: "2026-09-09T10:00:00",
    updatedAt: "2026-09-09T10:00:00"
}
```

Generate a unique ID for every task.

---

## 9. Task Creation

Clicking **Add Task** should open a modal or slide-over panel.

The form should contain:

### Task Title
Required.

### Description
Optional.

### Category

Options:

- Personal
- Work
- Important

### Priority

Options:

- Low
- Medium
- High

### Due Date

Date picker.

### Due Time

Optional time selector.

### Buttons

```text
Cancel
Create Task
```

Validate required fields before creating the task.

---

## 10. Task Card Design

Each task should appear as a clean card or list item.

Example:

```text
○ Finish Admin Dashboard

  Complete dashboard responsive layout

  Work      High

  Due: Sep 12, 2026

                         ⋮
```

Each task should contain:

- Completion checkbox
- Task title
- Description
- Category
- Priority
- Due date
- Due time
- Edit menu
- Delete option

---

## 11. Task Priority

Support three priorities.

### High
Visually prominent.

### Medium
Moderate emphasis.

### Low
Minimal emphasis.

Use Tailwind badge styles to distinguish priorities.

Do not depend only on color; include the priority name as text.

---

## 12. Task Completion

When the checkbox is clicked:

```javascript
completed = true
```

Completed tasks should:

- Have their title visually crossed out
- Appear less prominent
- Automatically move to the Completed section when filtered
- Remain stored until manually deleted

Allow completed tasks to be restored.

---

## 13. Editing Tasks

Clicking Edit should open the task form populated with the existing information.

Allow editing:

- Title
- Description
- Category
- Priority
- Date
- Time

Update `updatedAt` whenever a task is modified.

---

## 14. Delete Task

Allow the user to delete a task.

Before deletion, show a confirmation message such as:

```text
Are you sure you want to delete this task?
```

Provide:

```text
Cancel
Delete
```

---

## 15. Search

Create real-time task search.

Search should match:

- Task title
- Description
- Category

Search results should update while typing.

---

## 16. Filtering

Create filter controls for:

### Status
- All
- Active
- Completed

### Priority
- All
- High
- Medium
- Low

### Category
- All
- Work
- Personal
- Important

### Date
- Today
- Upcoming
- Overdue

Multiple filters should work together.

---

## 17. Sorting

Allow sorting by:

- Due date
- Priority
- Creation date
- Alphabetical order

Example dropdown:

```text
Sort by:
Due Date
Priority
Newest
Oldest
A-Z
```

---

## 18. Today Page

The Today page should show tasks whose due date matches today's date.

Divide them into:

```text
Morning

Afternoon

Evening
```

if due times are available.

Tasks without a specified time can appear under:

```text
Any Time
```

---

## 19. Upcoming Page

Show future tasks.

Group tasks by date.

Example:

```text
Tomorrow
--------------------------------
Task A
Task B

Friday, September 11
--------------------------------
Task C

Saturday, September 12
--------------------------------
Task D
```

---

## 20. Overdue Logic

A task is overdue when:

```javascript
dueDate < today && completed === false
```

Overdue tasks should have a visible indicator.

Example:

```text
Overdue by 2 days
```

---

## 21. Completed Tasks Page

Display all completed tasks.

Show:

- Task title
- Category
- Original due date
- Completion status

Provide an option to restore the task.

Also add:

```text
Clear Completed
```

with confirmation before deleting all completed tasks.

---

## 22. Empty States

Create meaningful empty states.

Example:

```text
No tasks for today.

You're all caught up.
```

For search:

```text
No matching tasks found.
```

For completed:

```text
No completed tasks yet.
```

---

## 23. LocalStorage

All tasks must persist using Browser LocalStorage.

Use a storage key such as:

```javascript
mytask_tasks
```

Create reusable functions:

```javascript
getTasks()
saveTasks()
addTask()
updateTask()
deleteTask()
```

Application data must survive browser refresh.

---

## 24. Initial Demo Data

On first launch only, create several sample tasks so the UI does not look empty.

Example:

```text
Finish dashboard design

Review project requirements

Prepare tomorrow's work

Update documentation
```

Do not recreate demo data once the user begins using the application.

---

## 25. User Interface Design

Create a professional SaaS-style dashboard.

Design characteristics:

- Clean
- Modern
- Minimal
- Spacious
- Easy to scan
- Soft borders
- Rounded cards
- Subtle shadows
- Consistent spacing
- Professional typography

Avoid excessive gradients or unnecessary animations.

---

## 26. Tailwind Requirements

Use Tailwind utility classes extensively.

Maintain consistent spacing values.

Example:

```html
rounded-xl
border
shadow-sm
p-4
gap-4
text-sm
font-medium
```

Create reusable CSS only when Tailwind utilities are insufficient.

---

## 27. Responsive Design

Support:

### Desktop
1440px+

### Laptop
1024px+

### Tablet
768px+

### Mobile
320px+

On mobile:

- Sidebar becomes a drawer
- Statistics cards stack or use a 2-column grid
- Task controls remain usable
- Form modal fits the screen
- Task information wraps correctly

---

## 28. Accessibility

Include:

- Semantic HTML
- Labels for all form controls
- Keyboard-friendly modal behavior
- Visible focus states
- ARIA labels where appropriate
- Sufficient contrast
- Buttons should have accessible names

---

## 29. JavaScript Architecture

Keep application logic modular.

### storage.js

Responsible for:

```text
LocalStorage
Data loading
Data saving
```

### tasks.js

Responsible for:

```text
Create task
Update task
Delete task
Complete task
```

### filters.js

Responsible for:

```text
Search
Filtering
Sorting
```

### ui.js

Responsible for:

```text
Rendering tasks
Modal handling
UI updates
Notifications
```

### app.js

Responsible for:

```text
Application initialization
Event listeners
Page state
Connecting modules
```

---

## 30. Reusable Functions

Create clear reusable functions such as:

```javascript
renderTasks()
renderStats()
createTask()
editTask()
deleteTask()
toggleTaskComplete()
filterTasks()
sortTasks()
openTaskModal()
closeTaskModal()
```

Avoid duplicated logic.

---

## 31. Notifications

Display small toast notifications.

Examples:

```text
Task created successfully.

Task updated successfully.

Task completed.

Task deleted.
```

Toast messages should disappear automatically.

---

## 32. Statistics

Calculate statistics dynamically.

```javascript
totalTasks
activeTasks
completedTasks
todayTasks
overdueTasks
```

Do not hardcode values.

---

## 33. Settings Page

Create a basic settings page.

Options can include:

### Default Task Priority

```text
Low
Medium
High
```

### Default Category

```text
Personal
Work
Important
```

### Confirm Before Delete

```text
On / Off
```

Store preferences using LocalStorage.

---

## 34. Future-Ready Architecture

Design the code so future features can be added later.

Potential future features:

- User login
- Cloud database
- Multiple projects
- Subtasks
- Recurring tasks
- Task reminders
- Calendar view
- Drag-and-drop
- Kanban board
- Notes
- Attachments
- Tags
- Dark mode
- PWA support
- Notifications
- Analytics
- Team collaboration

Do not implement these unless specifically requested.

---

## 35. Development Phases

### Phase 1 – Project Setup

Create:

- Folder structure
- HTML shell
- Tailwind setup
- Sidebar
- Header
- Responsive layout

### Phase 2 – Task UI

Build:

- Task list
- Task cards
- Task modal
- Form
- Priority badges
- Category badges

### Phase 3 – Task CRUD

Implement:

- Add
- Read
- Edit
- Delete
- Complete
- Restore

### Phase 4 – LocalStorage

Implement persistence.

Test:

```text
Create task
Refresh browser
Task remains
```

### Phase 5 – Search & Filters

Implement:

- Search
- Priority filter
- Status filter
- Category filter
- Date filter
- Sorting

### Phase 6 – Dashboard

Implement dynamic statistics.

### Phase 7 – Pages

Complete:

- Dashboard
- Today
- Upcoming
- Completed
- Settings

### Phase 8 – Responsive Design

Optimize:

- Desktop
- Tablet
- Mobile

### Phase 9 – QA

Test:

- Task creation
- Task editing
- Deletion
- Completion
- Restoration
- Filters
- Search
- Sorting
- LocalStorage
- Responsive layout
- Empty states

---

## 36. Coding Rules

Follow these rules strictly:

1. Use semantic HTML.
2. Use Tailwind CSS for styling.
3. Use Vanilla JavaScript only.
4. Do not introduce unnecessary dependencies.
5. Keep functions small and reusable.
6. Do not duplicate code.
7. Use meaningful variable names.
8. Add concise comments only where necessary.
9. Handle missing or corrupted LocalStorage data safely.
10. Keep UI state synchronized with stored task data.
11. Every major feature must work before moving to the next development phase.
12. Do not leave placeholder buttons that perform no action.

---

## 37. Acceptance Criteria

The project is considered complete when I can:

- Open the application in a browser
- Create a task
- Edit a task
- Delete a task
- Complete a task
- Restore a completed task
- Search tasks
- Filter tasks
- Sort tasks
- View today's tasks
- View upcoming tasks
- Identify overdue tasks
- View completed tasks
- Refresh the browser without losing data
- Use the application comfortably on desktop and mobile

---

## 38. First Implementation Instruction

Start with **Phase 1 only**.

Create the complete project structure and implement:

1. Main dashboard layout
2. Responsive sidebar
3. Header
4. Dashboard statistic cards
5. Task toolbar
6. Static example task cards
7. Add Task modal UI

Do not implement the full JavaScript CRUD system until the initial interface and project architecture are clean and working.

After Phase 1 is complete, review the existing code before proceeding to Phase 2.
