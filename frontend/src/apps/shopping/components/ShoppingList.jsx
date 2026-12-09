import { useState } from "react";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";

export default function ShoppingList({ items, error, onToggle, onClear, onStart }) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }
  const [actionStatus, setActionStatus] = useState("");
  const text = [...groups.entries()].map(([category, categoryItems]) => (
    `${category}\n${categoryItems.map(item => `— ${item.name}`).join("\n")}`
  )).join("\n\n");

  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setActionStatus("Список скопирован");
    } catch {
      setActionStatus("Не удалось скопировать список");
    }
  };

  const downloadList = () => {
    const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `Покупки-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setActionStatus("Список скачан");
  };

  if (!items.length) {
    return (
      <section className="shopping-empty">
        <Icon name="shopping-cart" size={40} />
        <h2>Список покупок пуст</h2>
        <p>Проверьте продукты по категориям и соберите новый список.</p>
        <Button variant="primary" onClick={onStart}>Составить список покупок</Button>
      </section>
    );
  }

  return (
    <section className="shopping-result">
      <header className="shopping-result__header">
        <div>
          <h2>Мой список покупок</h2>
        </div>
        <span className="shopping-result__count">{items.filter(item => item.checked).length} / {items.length}</span>
      </header>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="shopping-result__groups">
        {[...groups.entries()].map(([category, categoryItems]) => (
          <section className="shopping-result__category" key={category}>
            <h3>{category}</h3>
            <div className="shopping-check-list">
              {categoryItems.map(item => (
                <label className={`shopping-check${item.checked ? " shopping-check--checked" : ""}`} key={item.id}>
                  <input className="shopping-check__input" type="checkbox" checked={item.checked} onChange={() => onToggle(item.id)} />
                  <span className="shopping-check__text">{item.name}</span>
                </label>
              ))}
            </div>
          </section>
        ))}
      </div>
      {actionStatus && <p className="shopping-result__status" role="status">{actionStatus}</p>}
      <footer className="shopping-result__footer">
        <Button onClick={copyList}><Icon name="note" size={18} />Скопировать</Button>
        <Button onClick={downloadList}><Icon name="download" size={18} />Скачать</Button>
        <Button variant="danger-ghost" onClick={onClear}><Icon name="delete" size={18} />Очистить список</Button>
        <Button variant="primary" onClick={onStart}>Составить новый список</Button>
      </footer>
    </section>
  );
}
