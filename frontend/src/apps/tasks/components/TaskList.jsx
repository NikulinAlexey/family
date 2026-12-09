import Icon from "@/shared/ui/Icon.jsx";
import { cn } from "@/shared/lib/cn";

function TaskRow({ task, pending, onToggle, onEdit }) {
  const progress = task.chain_total ? (task.chain_position / task.chain_total) * 100 : 0;
  return (
    <div
      className={cn("task", task.urgency_level, task.chain_id && "chain-task", pending && "task-completed-pending")}
      style={task.chain_id ? { "--chain-progress": `${progress}%` } : undefined}
    >
      <input
        className="task__checkbox"
        type="checkbox"
        aria-label={`Выполнить: ${task.text}`}
        checked={pending}
        onChange={event => onToggle(task, event.target.checked)}
      />
      <button type="button" className="task-text" onClick={() => onEdit(task)}>{task.text}</button>
      {task.repeat_days && (
        <span className="task-repeat-icon" title={`Повторяется каждые ${task.repeat_days} дн.`}>
          <Icon name="repeat" size={18} />
        </span>
      )}
    </div>
  );
}

export default function TaskList({ tasks, pendingIds, onToggle, onEdit }) {
  const groups = new Map();
  for (const task of tasks) {
    const category = task.category || "Без категории";
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(task);
  }
  const sortedGroups = [...groups.entries()].sort(([a], [b]) => {
    if (a === "Без категории") return 1;
    if (b === "Без категории") return -1;
    return a.localeCompare(b, "ru");
  });

  return (
    <div className="task-categories">
      {sortedGroups.map(([category, categoryTasks]) => (
        <section className="task-category" key={category} aria-label={`Категория: ${category}`}>
          <header className="task-category__header">
            <h2 className="task-category__title">{category}</h2>
            <span className="task-category__count">{categoryTasks.length}</span>
          </header>
          <div className="task-list">
            {categoryTasks.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                pending={pendingIds.has(task.id)}
                onToggle={onToggle}
                onEdit={onEdit}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
