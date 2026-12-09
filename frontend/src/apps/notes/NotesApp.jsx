import { useCallback, useEffect, useState } from "react";
import Header from "@/shared/ui/Header.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import NoteModal from "./components/NoteModal.jsx";
import "./notes.scss";

export default function NotesApp() {
  const { familyId } = useAuth();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  const refresh = useCallback(async () => {
    if (!familyId) {
      setNotes([]);
      setLoading(false);
      return;
    }
    const data = await apiRequest(`/families/${familyId}/notes`);
    setNotes(data.items);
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

  const saveNote = async payload => {
    setError("");
    try {
      await apiRequest(editor?.id ? `/families/${familyId}/notes/${editor.id}` : `/families/${familyId}/notes`, {
        method: editor?.id ? "PATCH" : "POST",
        body: payload,
      });
      await refresh();
      setEditor(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeNote = async () => {
    setError("");
    try {
      await apiRequest(`/families/${familyId}/notes/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      await refresh();
    } catch (requestError) {
      setDeleteId(null);
      setError(requestError.message);
    }
  };

  return (
    <>
      <Header
        title="Заметки"
        actions={(
          <Button variant="primary" className="btn--text-md" onClick={() => setEditor({})} aria-label="Добавить заметку">
            <Icon name="plus" size={18} /> <span className="btn__label">Добавить заметку</span>
          </Button>
        )}
      />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container notes">
            {!familyId && <p className="empty">Выберите семью в меню аккаунта</p>}
            {error && !editor && <p className="form-error" role="alert">{error}</p>}
            {loading && <div className="loading"><span className="spinner" /><span className="loading__text">Загрузка</span></div>}
            {!loading && familyId && !notes.length && (
              <section className="notes-empty">
                <Icon name="note" size={36} />
                <h2>Заметок пока нет</h2>
                <p>Добавьте первую запись через кнопку в шапке.</p>
              </section>
            )}
            <div className="notes__grid">
              {notes.map(note => (
                <button type="button" className="note-card" key={note.id} onClick={() => setEditor(note)} aria-label="Редактировать заметку">
                  <span className="note-card__text">{note.text}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
      {editor && (
        <NoteModal
          note={editor.id ? editor : null}
          error={error}
          onSave={saveNote}
          onCancel={() => setEditor(null)}
          onAskDelete={() => {
            setDeleteId(editor.id);
            setEditor(null);
          }}
        />
      )}
      {deleteId && (
        <ConfirmModal
          title="Удалить заметку?"
          text="Это действие нельзя отменить."
          onConfirm={removeNote}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </>
  );
}
