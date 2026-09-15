const TaskService = (() => {
  function createTask(values) {
    const now = new Date().toISOString();
    const task = {
      id: crypto.randomUUID ? crypto.randomUUID() : `task-${Date.now()}`,
      title: values.title.trim(),
      description: values.description.trim(),
      category: values.category,
      priority: values.priority,
      dueDate: values.dueDate,
      dueTime: values.dueTime,
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    const tasks = TaskStorage.getTasks();
    tasks.unshift(task);
    TaskStorage.saveTasks(tasks);
    return task;
  }

  return { createTask };
})();
