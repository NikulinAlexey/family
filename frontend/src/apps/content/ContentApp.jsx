import { useCallback, useEffect, useState } from "react";
import Header from "@/shared/ui/Header.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import ContentItemModal from "./components/ContentItemModal.jsx";
import { CONTENT_COLUMNS } from "./contentColumns.js";
import "./content.scss";

export default function ContentApp() {
  const { familyId } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);

  const refresh = useCallback(async () => {
    if (!familyId) {
      setItems([]);
      setLoading(false);
      return;
    }
    const data = await apiRequest(`/families/${familyId}/content`);
    setItems(data.items);
  }, [familyId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    refresh().catch(requestError => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  const saveItem = async payload => {
    setError("");
    try {
      await apiRequest(editor?.item ? `/families/${familyId}/content/${editor.item.id}` : `/families/${familyId}/content`, {
        method: editor?.item ? "PATCH" : "POST",
        body: payload,
      });
      await refresh();
      setEditor(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const moveItem = async (itemId, column) => {
    const item = items.find(current => current.id === itemId);
    if (!item || item.column === column) {
      setDragOverColumn(null);
      return;
    }
    const previousItems = items;
    setItems(current => [...current.filter(currentItem => currentItem.id !== itemId), { ...item, column }]);
    setDragOverColumn(null);
    setError("");
    try {
      const data = await apiRequest(`/families/${familyId}/content/${itemId}`, {
        method: "PATCH",
        body: { column },
      });
      setItems(current => current.map(currentItem => currentItem.id === itemId ? data.item : currentItem));
    } catch (requestError) {
      setItems(previousItems);
      setError(requestError.message);
    }
  };

  const removeItem = async () => {
    setError("");
    try {
      await apiRequest(`/families/${familyId}/content/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      await refresh();
    } catch (requestError) {
      setDeleteId(null);
      setError(requestError.message);
    }
  };

  return (
    <>
      <Header title="Контент" />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container content">
            {!familyId && <p className="empty">Выберите семью в меню аккаунта</p>}
            {error && !editor && <p className="form-error" role="alert">{error}</p>}
            {loading ? (
              <div className="loading"><span className="spinner" /><span className="loading__text">Загрузка</span></div>
            ) : (
              <div className="content-board__scroll">
                <div className="content-board">
                  {CONTENT_COLUMNS.map(column => {
                    const columnItems = items.filter(item => item.column === column.id);
                    return (
                      <section
                        className={dragOverColumn === column.id ? "content-column content-column--over" : "content-column"}
                        key={column.id}
                        onDragOver={event => {
                          event.preventDefault();
                          event.dataTransfer.dropEffect = "move";
                          setDragOverColumn(column.id);
                        }}
                        onDrop={event => {
                          event.preventDefault();
                          moveItem(event.dataTransfer.getData("text/plain"), column.id).catch(() => {});
                        }}
                      >
                        <header className="content-column__header">
                          <h2>{column.label}<span className="content-column__count">{columnItems.length}</span></h2>
                          <Button isSquare size="sm" variant="ghost" onClick={() => setEditor({ column: column.id })} aria-label={`Добавить карточку в колонку ${column.label}`}>
                            <Icon name="plus" size={18} />
                          </Button>
                        </header>
                        <div className="content-column__items">
                          {columnItems.map(item => (
                            <button
                              type="button"
                              className="content-card"
                              draggable
                              key={item.id}
                              onClick={() => setEditor({ item })}
                              onDragStart={event => {
                                event.dataTransfer.setData("text/plain", item.id);
                                event.dataTransfer.effectAllowed = "move";
                              }}
                              onDragEnd={() => setDragOverColumn(null)}
                            >
                              <span className="content-card__text">{item.text}</span>
                            </button>
                          ))}
                          {!columnItems.length && <p className="content-column__empty">Перетащите карточку сюда</p>}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      {editor && (
        <ContentItemModal
          item={editor.item || null}
          initialColumn={editor.column}
          error={error}
          onSave={saveItem}
          onCancel={() => setEditor(null)}
          onAskDelete={() => {
            setDeleteId(editor.item.id);
            setEditor(null);
          }}
        />
      )}
      {deleteId && (
        <ConfirmModal
          title="Удалить карточку?"
          text="Это действие нельзя отменить."
          onConfirm={removeItem}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </>
  );
}
