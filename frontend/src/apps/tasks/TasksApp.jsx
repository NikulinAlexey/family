import { useState } from "react";
import Header from "@/shared/ui/Header.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import TaskBoard from "./components/TaskBoard.jsx";
import "./scss/tasks.scss";

export default function TasksApp() {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [periodicOpen, setPeriodicOpen] = useState(false);
  const [taskModal, setTaskModal] = useState(null);

  return (
    <>
      <Header
        eyebrow="Семейные планы"
        title="Задачи"
        description="Актуальные дела, регулярные привычки и история выполнения."
        actions={(
          <>
            <Button
              className="btn--text-md"
              aria-label="Периодические задачи"
              title="Периодические задачи"
              onClick={() => setPeriodicOpen(true)}
            >
              <Icon name="repeat" size={18} /> <span className="btn__label">Периодические</span>
            </Button>
            <Button
              className="btn--text-md"
              aria-label="История выполнения"
              title="История выполнения"
              onClick={() => setHistoryOpen(true)}
            >
              <Icon name="clock" size={18} /> <span className="btn__label">История</span>
            </Button>
            <Button
              variant="primary"
              className="btn--text-md"
              aria-label="Добавить задачу"
              title="Добавить задачу"
              onClick={() => setTaskModal({ editId: null })}
            >
              <Icon name="plus" size={18} /> <span className="btn__label">Добавить</span>
            </Button>
          </>
        )}
      />
      <TaskBoard
        historyOpen={historyOpen}
        onCloseHistory={() => setHistoryOpen(false)}
        periodicOpen={periodicOpen}
        onOpenPeriodic={() => setPeriodicOpen(true)}
        onClosePeriodic={() => setPeriodicOpen(false)}
        taskModal={taskModal}
        onOpenTask={setTaskModal}
        onCloseTask={() => setTaskModal(null)}
      />
    </>
  );
}
