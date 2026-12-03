import { formatDate } from "@/shared/lib/format.js";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";

export default function HistoryModal({ history, onClose, onClear }) {
  const items = [...history].sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at));
  return (
    <Modal
      title="История"
      onClose={onClose}
      overlayClosable
      className="modal--history"
      footerClassName="modal__footer--divider"
      footer={<Button variant="danger-outline" onClick={onClear} disabled={!items.length}>Очистить историю</Button>}
    >
      <div className="history-list">
        {!items.length && <p className="empty">История пока пуста</p>}
        {items.map(item => (
          <div className="history-row" key={item.id}>
            <span className="history-row__text"><Icon name="check" size={16} /> {item.text}</span>
            <small className="history-row__date">{formatDate(item.completed_at)}</small>
          </div>
        ))}
      </div>
    </Modal>
  );
}
