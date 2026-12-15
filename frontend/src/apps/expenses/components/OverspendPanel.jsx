import { useCallback, useEffect, useMemo, useState } from "react";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import { formatMoney } from "../expenseUtils.js";
import OverspendModal from "./OverspendModal.jsx";

export default function OverspendPanel() {
  const { familyId } = useAuth();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  const refresh = useCallback(async () => {
    if (!familyId) {
      setEntries([]);
      setLoading(false);
      return;
    }
    const data = await apiRequest(`/families/${familyId}/overspending`);
    setEntries(data.items);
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

  useEffect(() => {
    const handleChange = () => refresh().catch(requestError => setError(requestError.message));
    window.addEventListener("family:overspending-changed", handleChange);
    return () => window.removeEventListener("family:overspending-changed", handleChange);
  }, [refresh]);

  const saveEntry = async payload => {
    setError("");
    try {
      await apiRequest(editor?.id ? `/families/${familyId}/overspending/${editor.id}` : `/families/${familyId}/overspending`, {
        method: editor?.id ? "PATCH" : "POST",
        body: payload,
      });
      await refresh();
      setEditor(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeEntry = async () => {
    setError("");
    try {
      await apiRequest(`/families/${familyId}/overspending/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      await refresh();
    } catch (requestError) {
      setDeleteId(null);
      setError(requestError.message);
    }
  };

  const groupedEntries = useMemo(() => {
    const groups = new Map();
    entries.forEach(entry => {
      if (!groups.has(entry.category)) groups.set(entry.category, []);
      groups.get(entry.category).push(entry);
    });
    return [...groups.entries()];
  }, [entries]);

  return (
    <>
      <section className="overspend-panel">
        <header className="overspend-panel__header">
          <h2>Сверх бюджета</h2>
          <Button size="sm" onClick={() => setEditor({})}><Icon name="plus" size={17} />Добавить</Button>
        </header>
        {error && !editor && <p className="form-error" role="alert">{error}</p>}
        {loading ? <div className="loading"><span className="spinner" /><span className="loading__text">Загрузка</span></div> : (
          <div className="overspend-list">
            {groupedEntries.map(([category, categoryEntries]) => (
              <section className="overspend-group" key={category}>
                <h3 className="overspend-group__title">{category}</h3>
                <div className="overspend-group__entries">
                  {categoryEntries.map(entry => (
                    <button type="button" className="overspend-entry" key={entry.id} onClick={() => setEditor(entry)}>
                      <strong className="overspend-entry__amount">{formatMoney(entry.amount)}</strong>
                      <span className="overspend-entry__target">должен счёту {entry.target_category}</span>
                      <span className="overspend-entry__edit">Изменить</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {!entries.length && <p className="empty">Записей пока нет</p>}
          </div>
        )}
      </section>
      {editor && (
        <OverspendModal
          entry={editor.id ? editor : null}
          error={error}
          onSave={saveEntry}
          onCancel={() => setEditor(null)}
          onAskDelete={() => {
            setDeleteId(editor.id);
            setEditor(null);
          }}
        />
      )}
      {deleteId && (
        <ConfirmModal
          title="Удалить запись?"
          text="Это действие нельзя отменить."
          onConfirm={removeEntry}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </>
  );
}
