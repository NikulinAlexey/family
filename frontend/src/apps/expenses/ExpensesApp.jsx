import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/app/AuthContext";
import Header from "@/shared/ui/Header";
import Button from "@/shared/ui/Button";
import EmptyState from "@/shared/ui/EmptyState";
import { listExpenses, deleteExpense } from "./api";
import { exportCsv } from "@/shared/lib/csv";
import AddExpenseDialog from "./components/AddExpenseDialog";
import ExpenseStats from "./components/ExpenseStats";
import ExpenseTable from "./components/ExpenseTable";
import ExpenseFilters from "./components/ExpenseFilters";
import PeriodSwitcher from "./components/PeriodSwitcher";
import { useFamilyRealtime } from "@/app/useFamilyRealtime";

function toDateInput(date) {
  return date.toISOString().slice(0, 10);
}

export default function ExpensesApp() {
  const { family } = useAuth();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [statsPeriod, setStatsPeriod] = useState("month");
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");

  const refresh = useCallback(async () => {
    if (!family) return;
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      if (category) params.category = category;
      if (q.trim()) params.q = q.trim();
      const data = await listExpenses(family.id, params);
      setItems(data.items || []);
      setStats(data.stats);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [family, from, to, category, q]);

  useEffect(() => { refresh(); }, [refresh]);
  useFamilyRealtime(family?.id, "expenses", refresh);

  const remove = async (item) => {
    if (!confirm(`Удалить «${item.text}»?`)) return;
    await deleteExpense(family.id, item.id);
    refresh();
  };

  const handlePeriod = (p) => {
    setStatsPeriod(p);
    const now = new Date();
    let fromDate = null;
    if (p === "day") {
      fromDate = now;
    } else if (p === "week") {
      fromDate = new Date(now);
      fromDate.setDate(now.getDate() - 6);
    } else if (p === "month") {
      fromDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (p === "year") {
      fromDate = new Date(now.getFullYear(), 0, 1);
    }
    setFrom(fromDate ? toDateInput(fromDate) : "");
    setTo(p === "all" ? "" : toDateInput(now));
  };

  const handleExport = () => {
    exportCsv(`expenses-${new Date().toISOString().slice(0, 10)}.csv`, items, [
      { key: "spent_on", label: "Дата" },
      { key: "text", label: "Описание" },
      { key: "amount", label: "Сумма" },
      { key: "category", label: "Категория" },
      { key: "author_name", label: "Автор" },
    ]);
  };

  if (!family) {
    return (
      <div className="container">
        <Header title="Расходы" />
        <EmptyState icon="wallet" title="Нужна семья" description="Чтобы вести расходы, сначала создайте семью или вступите в существующую." />
      </div>
    );
  }

  return (
    <>
      <Header
        title="Расходы"
        className="header--many-actions"
        actions={
          <>
            <PeriodSwitcher value={statsPeriod} onChange={handlePeriod} />
            <Button icon="download" variant="ghost" onClick={handleExport} disabled={!items.length} title={items.length ? "Выгрузить CSV" : "Пока нет данных для выгрузки"}>
              <span className="btn--text-md">CSV</span>
            </Button>
            <Button icon="refresh" variant="ghost" onClick={refresh} disabled={loading} title="Обновить список" aria-label="Обновить список" />
            <Button icon="plus" onClick={() => { setEditing(null); setShowAdd(true); }} title="Добавить расход" aria-label="Добавить расход" />
          </>
        }
      />
      <div className="page__main">
        <div className="page__scroll">
          <div className="page__content container">
            {error && <div className="alert alert--error">{error}</div>}

            {stats && <ExpenseStats stats={stats} />}

            <ExpenseFilters
              from={from} to={to} category={category} q={q}
              onFrom={setFrom} onTo={setTo} onCategory={setCategory} onQ={setQ}
              onReset={() => { setFrom(""); setTo(""); setCategory(""); setQ(""); setStatsPeriod("all"); }}
            />

            {loading ? (
              <div className="loading-inline">Загружаем расходы…</div>
            ) : items.length ? (
              <ExpenseTable items={items} onEdit={(item) => { setEditing(item); setShowAdd(true); }} onDelete={remove} />
            ) : (
              <EmptyState
                icon="wallet"
                title={from || to || category || q ? "Ничего не найдено" : "Пока нет расходов"}
                description={from || to || category || q ? "Попробуйте изменить фильтры." : "Добавьте первую покупку — и вы увидите статистику."}
                action={!(from || to || category || q) && <Button icon="plus" onClick={() => setShowAdd(true)}>Добавить расход</Button>}
              />
            )}
          </div>
        </div>
      </div>

      {showAdd && (
        <AddExpenseDialog
          familyId={family.id}
          editing={editing}
          onClose={() => setShowAdd(false)}
          onSaved={() => { setShowAdd(false); refresh(); }}
        />
      )}
    </>
  );
}
