const TaskStorage = (() => {
  const KEY = 'mytask_tasks';

  function getTasks() {
    try {
      const stored = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(stored) ? stored : [];
    } catch {
      return [];
    }
  }

  function saveTasks(tasks) {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  }

  return { getTasks, saveTasks };
})();
