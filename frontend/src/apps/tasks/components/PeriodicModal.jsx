import { formatDate } from "@/shared/lib/format.js";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";

const MAX_PERIODIC_DATES = 4;

export default function PeriodicModal({ tasks, onClose, onDelete }) {
  return (
    <Modal title="Периодические" onClose={onClose} overlayClosable className="modal--periodic">
      <div className="periodic-list">
        {!tasks.length && <p className="empty">Периодических заданий пока нет</p>}
        {tasks.map(task => {
          const dates = task.completed_dates.slice(-MAX_PERIODIC_DATES).reverse();
          return (
            <div className="periodic-item" key={task.id}>
              <div className="periodic-top">
                <div className="periodic-title">{task.text}</div>
                <Button
                  className="periodic-delete"
                  isSquare
                  size="sm"
                  variant="danger-ghost"
                  title="Удалить периодическое задание"
                  aria-label="Удалить периодическое задание"
                  onClick={() => onDelete(task)}
                >
                  <Icon name="delete" size={18} />
                </Button>
              </div>
              <div className="periodic-info">Каждые {task.repeat_days} дн.</div>
              {!dates.length ? (
                <p className="periodic-empty">Пока не выполнялось</p>
              ) : (
                <ul className="periodic-dates">
                  {dates.map((date, index) => <li className="periodic-dates__item" key={index}><Icon name="check" size={14} /> {formatDate(date)}</li>)}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
