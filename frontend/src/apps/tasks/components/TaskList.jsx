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
  return (
    <div className="task-list">
      {tasks.map(task => (
        <TaskRow
          key={task.id}
          task={task}
          pending={pendingIds.has(task.id)}
          onToggle={onToggle}
          onEdit={onEdit}
        />
      ))}
    </div>
  );
}
