const TaskUI = (() => {
  const classNames = {
    Work: 'badge-work', Personal: 'badge-personal', Important: 'badge-important',
    High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low',
  };

  function formatDueDate(task) {
    if (!task.dueDate) return 'No due date';
    const date = new Date(`${task.dueDate}T00:00:00`);
    const due = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    return `Due ${due}${task.dueTime ? ` · ${task.dueTime}` : ''}`;
  }

  function buildTaskCard(task) {
    const article = document.createElement('article');
    article.className = 'task-card';
    article.dataset.taskId = task.id;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox'; checkbox.className = 'task-check'; checkbox.setAttribute('aria-label', `Mark ${task.title} complete`);
    const details = document.createElement('div'); details.className = 'min-w-0 flex-1';
    const heading = document.createElement('div'); heading.className = 'flex flex-wrap items-center gap-2';
    const title = document.createElement('h3'); title.textContent = task.title;
    const category = document.createElement('span'); category.className = `badge ${classNames[task.category]}`; category.textContent = task.category;
    const priority = document.createElement('span'); priority.className = `badge ${classNames[task.priority]}`; priority.textContent = task.priority;
    const description = document.createElement('p'); description.textContent = task.description || 'No description';
    const dueDate = document.createElement('time'); dueDate.className = 'task-due'; dueDate.textContent = formatDueDate(task);
    const menu = document.createElement('button'); menu.className = 'menu-button'; menu.type = 'button'; menu.setAttribute('aria-label', `More options for ${task.title}`); menu.textContent = '⋮';
    heading.append(title, category, priority); details.append(heading, description, dueDate); article.append(checkbox, details, menu);
    return article;
  }

  function renderCreatedTasks() {
    const list = document.getElementById('task-list');
    TaskStorage.getTasks().slice().reverse().forEach((task) => list.prepend(buildTaskCard(task)));
  }

  function prependTask(task) {
    document.getElementById('task-list').prepend(buildTaskCard(task));
  }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    const styles = type === 'error' ? 'bg-rose-600' : 'bg-slate-900';
    toast.className = `rounded-lg ${styles} px-4 py-3 text-sm font-medium text-white shadow-lg`; toast.textContent = message;
    document.getElementById('toast-region').append(toast);
    window.setTimeout(() => toast.remove(), 3000);
  }

  return { renderCreatedTasks, prependTask, showToast };
})();
