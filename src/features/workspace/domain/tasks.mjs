export const TASK_PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'];

export function compareTaskPriority(a, b) {
  const rank = (task) => TASK_PRIORITIES.indexOf(TASK_PRIORITIES.includes(task.priority) ? task.priority : 'Medium');
  return rank(a) - rank(b) || (a.order ?? 0) - (b.order ?? 0);
}
