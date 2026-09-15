(function () {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const modal = document.getElementById('task-modal');
  const titleInput = document.getElementById('task-title');
  const searchInput = document.getElementById('task-search');
  const toggleSidebar = (show) => { sidebar.classList.toggle('-translate-x-full', !show); backdrop.classList.toggle('hidden', !show); };
  document.getElementById('open-sidebar')?.addEventListener('click', () => toggleSidebar(true));
  document.getElementById('close-sidebar')?.addEventListener('click', () => toggleSidebar(false));
  backdrop?.addEventListener('click', () => toggleSidebar(false));
  const openModal = () => { modal.classList.remove('hidden'); modal.classList.add('flex'); titleInput?.focus(); };
  const closeModal = () => { modal.classList.add('hidden'); modal.classList.remove('flex'); };
  document.querySelectorAll('[data-open-modal]').forEach((button) => button.addEventListener('click', openModal));
  document.querySelectorAll('[data-close-modal]').forEach((button) => button.addEventListener('click', closeModal));
  modal?.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') { closeModal(); toggleSidebar(false); } });
  const form = modal?.querySelector('form');
  let validationToastShown = false;
  form?.addEventListener('invalid', () => {
    if (!validationToastShown) {
      TaskUI.showToast('Please enter a task title before submitting.', 'error');
      validationToastShown = true;
      window.setTimeout(() => { validationToastShown = false; }, 1000);
    }
  }, true);
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const task = TaskService.createTask({
      title: titleInput.value,
      description: document.getElementById('task-description').value,
      category: document.getElementById('task-category').value,
      priority: document.getElementById('task-priority').value,
      dueDate: document.getElementById('task-date').value,
      dueTime: document.getElementById('task-time').value,
    });
    TaskUI.prependTask(task);
    TaskFilters.filterTasks(searchInput.value);
    form.reset();
    closeModal();
    TaskUI.showToast('Task created successfully.');
  });
  const now = new Date();
  document.getElementById('current-date').textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  TaskUI.renderCreatedTasks();
  searchInput?.addEventListener('input', () => TaskFilters.filterTasks(searchInput.value));
  document.getElementById('header-search-button')?.addEventListener('click', () => {
    document.getElementById('all-tasks').scrollIntoView({ behavior: 'smooth', block: 'start' });
    searchInput?.focus();
  });
})();
