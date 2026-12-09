import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TaskList from "./TaskList.jsx";
import Modals from "./Modals.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";

const COMPLETION_DELAY = 4000;

export default function TaskBoard({
  historyOpen,
  onCloseHistory,
  periodicOpen,
  onOpenPeriodic,
  onClosePeriodic,
  taskModal,
  onOpenTask,
  onCloseTask,
}) {
  const { familyId } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState(null);
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const completionTimers = useRef(new Map());

  const refresh = useCallback(async () => {
    if (!familyId) return;
    const [taskData, historyData] = await Promise.all([
      apiRequest(`/families/${familyId}/tasks`),
      apiRequest(`/families/${familyId}/tasks-history?limit=100`),
    ]);
    setTasks(taskData.items);
    setHistory(historyData.items);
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
    const timers = completionTimers.current;
    return () => {
      active = false;
      timers.forEach(timer => clearTimeout(timer));
      timers.clear();
    };
  }, [refresh]);

  const runAction = async action => {
    setError("");
    try {
      await action();
      await refresh();
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    }
  };

  const handleSaveTask = async form => {
    const texts = form.texts;
    if (!texts.length) {
      setError("Введите хотя бы одно задание");
      return;
    }
    const repeatDays = form.repeatMode === "days" ? Number(form.days) : null;
    if (repeatDays !== null && (!Number.isInteger(repeatDays) || repeatDays < 1)) {
      setError("Введите целое число дней больше 0");
      return;
    }

    if (!form.category.trim()) {
      setError("Укажите категорию");
      return;
    }
    const payload = { category: form.category.trim(), repeat_days: repeatDays, urgency: form.urgency };
    const saved = await runAction(async () => {
      if (form.editId) {
        await apiRequest(`/families/${familyId}/tasks/${form.editId}`, {
          method: "PATCH",
          body: { ...payload, text: texts[0] },
        });
      } else {
        await apiRequest(`/families/${familyId}/tasks`, {
          method: "POST",
          body: { ...payload, texts },
        });
      }
    });
    if (saved) onCloseTask();
  };

  const clearPending = useCallback(id => {
    const timer = completionTimers.current.get(id);
    if (timer) clearTimeout(timer);
    completionTimers.current.delete(id);
    setPendingIds(previous => {
      const next = new Set(previous);
      next.delete(id);
      return next;
    });
  }, []);

  const handleTogglePending = (task, checked) => {
    if (!checked) {
      clearPending(task.id);
      return;
    }
    setPendingIds(previous => new Set(previous).add(task.id));
    const timer = setTimeout(async () => {
      clearPending(task.id);
      await runAction(() => apiRequest(`/families/${familyId}/tasks/${task.id}/complete`, { method: "POST" }));
    }, COMPLETION_DELAY);
    completionTimers.current.set(task.id, timer);
  };

  const askDeleteTask = () => {
    if (!taskModal) return;
    setConfirmState({
      title: "Удалить задание?",
      text: "Это действие нельзя отменить.",
      kind: "task",
      taskId: taskModal.editId,
    });
    onCloseTask();
  };

  const askDeletePeriodic = task => {
    setConfirmState({
      title: task.chain_id ? "Удалить цепочку?" : "Удалить периодическое задание?",
      text: "Оно больше не будет повторяться.",
      kind: "periodic",
      taskId: task.id,
    });
    onClosePeriodic();
  };

  const handleConfirmDelete = async () => {
    if (!confirmState) return;
    const deleted = await runAction(() => apiRequest(
      `/families/${familyId}/tasks/${confirmState.taskId}`,
      { method: "DELETE" },
    ));
    if (deleted) {
      const wasPeriodic = confirmState.kind === "periodic";
      setConfirmState(null);
      if (wasPeriodic) onOpenPeriodic();
    }
  };

  const clearHistory = async () => {
    if (!window.confirm("Очистить всю историю выполненных заданий? Это действие нельзя отменить.")) return;
    await runAction(() => apiRequest(`/families/${familyId}/tasks-history`, { method: "DELETE" }));
  };

  const visibleTasks = useMemo(() => tasks.filter(task => task.is_due), [tasks]);
  const categories = useMemo(() => [...new Set(tasks.map(task => task.category || "Без категории"))].sort((a, b) => a.localeCompare(b, "ru")), [tasks]);
  const editTask = taskModal?.editId ? tasks.find(task => task.id === taskModal.editId) || null : null;

  return (
    <>
      <main className="page__main">
        <div className="page__scroll">
          <div className="container tasks">
            {loading && <div className="loading" aria-live="polite"><span className="spinner" /><span className="loading__text">Загрузка</span></div>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <TaskList
              tasks={visibleTasks}
              pendingIds={pendingIds}
              onToggle={handleTogglePending}
              onEdit={task => onOpenTask({ editId: task.id })}
            />
            {!loading && !visibleTasks.length && <p className="empty">Заданий пока нет. Добавьте первое через кнопку в шапке.</p>}
          </div>
        </div>
      </main>

      <Modals
        taskModal={taskModal}
        editTask={editTask}
        categories={categories}
        actionError={error}
        onSaveTask={handleSaveTask}
        onCloseTask={onCloseTask}
        onAskDeleteTask={askDeleteTask}
        confirmState={confirmState}
        onConfirmDelete={handleConfirmDelete}
        onCloseConfirm={() => setConfirmState(null)}
        historyOpen={historyOpen}
        history={history}
        onCloseHistory={onCloseHistory}
        onClearHistory={clearHistory}
        periodicOpen={periodicOpen}
        tasks={tasks.filter(task => task.repeat_days)}
        onClosePeriodic={onClosePeriodic}
        onDeletePeriodic={askDeletePeriodic}
      />
    </>
  );
}
