import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Header from "@/shared/ui/Header.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useFamilyRealtime } from "@/shared/api/useFamilyRealtime.js";
import { useAuth } from "@/app/AuthContext.jsx";
import ExpenseModal from "./components/ExpenseModal.jsx";
import BudgetModal from "./components/BudgetModal.jsx";
import ExpenseHistoryModal from "./components/ExpenseHistoryModal.jsx";
import CategoryDetailsModal from "./components/CategoryDetailsModal.jsx";
import SalaryModal from "./components/SalaryModal.jsx";
import {
  DEFAULT_CATEGORIES,
  currentMonthKey,
  expenseTotal,
  formatMoney,
  localDateInput,
  monthLabel,
  shiftMonth,
} from "./expenseUtils.js";
import "./expenses.scss";

export default function ExpensesApp() {
  const { familyId } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [budgetItems, setBudgetItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [editor, setEditor] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [salaryOpen, setSalaryOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const importRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!familyId) return;
    const [expenseData, budgetData] = await Promise.all([
      apiRequest(`/families/${familyId}/expenses?limit=5000`),
      apiRequest(`/families/${familyId}/expenses-budgets`),
    ]);
    setExpenses(expenseData.items);
    setBudgetItems(budgetData.items);
  }, [familyId]);

  useFamilyRealtime(familyId, refresh);

  useEffect(() => {
    let active = true;
    setExpenses([]);
    setBudgetItems([]);
    setLoading(true);
    setError("");
    setNotice("");
    refresh().catch(requestError => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  const budgets = useMemo(() => Object.fromEntries(budgetItems.map(item => [item.category, item.amount])), [budgetItems]);
  const categories = useMemo(() => {
    const custom = [...new Set([...expenses.map(item => item.category), ...budgetItems.map(item => item.category)])]
      .filter(category => !DEFAULT_CATEGORIES.includes(category)).sort((a, b) => a.localeCompare(b, "ru"));
    return [...DEFAULT_CATEGORIES, ...custom];
  }, [expenses, budgetItems]);
  const months = useMemo(() => {
    const values = new Set(expenses.map(expense => expense.date.slice(0, 7)));
    values.add(currentMonthKey());
    return [...values].sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const saveExpenses = async payloads => {
    setError("");
    const items = Array.isArray(payloads) ? payloads : [payloads];
    try {
      await apiRequest(editor?.id ? `/families/${familyId}/expenses/${editor.id}` : items.length > 1 ? `/families/${familyId}/expenses/batch` : `/families/${familyId}/expenses`, {
        method: editor?.id ? "PATCH" : "POST",
        body: editor?.id ? items[0] : items.length > 1 ? { expenses: items } : items[0],
      });
      await refresh();
      setEditor(null);
      setNotice(items.length > 1 ? `Добавлено расходов: ${items.length}` : "Расход сохранён");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeExpense = async () => {
    try {
      await apiRequest(`/families/${familyId}/expenses/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      await refresh();
      setNotice("Расход удалён");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const saveBudgets = async values => {
    setError("");
    try {
      await apiRequest(`/families/${familyId}/expenses-budgets`, { method: "PUT", body: { budgets: values } });
      await refresh();
      setBudgetOpen(false);
      setNotice("Бюджеты сохранены");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const exportData = () => {
    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      expenses: expenses.map(expense => ({
        id: expense.external_id || expense.id,
        item: expense.item,
        category: expense.category,
        amount: expense.amount,
        date: expense.date,
        quantity: expense.quantity,
        unit: expense.unit,
      })),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `расходы_резервная_копия_${localDateInput()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importData = async file => {
    if (!file) return;
    setError("");
    setNotice("");
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.expenses) || !data.expenses.length) throw new Error("В файле нет расходов");
      const result = await apiRequest(`/families/${familyId}/expenses/import`, {
        method: "POST",
        body: { expenses: data.expenses },
      });
      await refresh();
      setNotice(`Импорт завершён: добавлено ${result.inserted}, уже существовало ${result.existing}`);
    } catch (requestError) {
      setError(requestError.message || "Не удалось прочитать резервную копию");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const summaryMonths = [0, -1, -2].map(offset => {
    const month = shiftMonth(currentMonthKey(), offset);
    return { month, total: expenseTotal(expenses.filter(expense => expense.date.startsWith(month))) };
  });
  const monthExpenses = expenses.filter(expense => expense.date.startsWith(selectedMonth));
  const categoryRows = categories.map(category => {
    const amount = expenseTotal(monthExpenses.filter(expense => expense.category === category));
    return { category, amount, budget: Number(budgets[category] || 0) };
  }).sort((a, b) => b.amount - a.amount || DEFAULT_CATEGORIES.indexOf(a.category) - DEFAULT_CATEGORIES.indexOf(b.category));
  const maxCategoryAmount = Math.max(...categoryRows.map(row => row.amount), 1);

  return (
    <>
      <Header
        eyebrow="Семейный бюджет"
        title="Расходы"
        className="header--many-actions"
        actions={(
          <>
            <Button className="btn--text-md" onClick={() => setBudgetOpen(true)} aria-label="Настроить бюджеты" title="Настроить бюджеты"><Icon name="activity" size={18} /><span className="btn__label">Бюджеты</span></Button>
            <Button className="btn--text-md" onClick={() => setSalaryOpen(true)} aria-label="Расчёт зарплаты" title="Расчёт зарплаты"><Icon name="calculator" size={18} /><span className="btn__label">Расчёт зарплаты</span></Button>
            <Button className="btn--text-md" onClick={() => setHistoryOpen(true)} aria-label="История расходов" title="История расходов"><Icon name="clock" size={18} /><span className="btn__label">История</span></Button>
            <Button className="btn--text-md" onClick={exportData} aria-label="Скачать резервную копию" title="Скачать резервную копию"><Icon name="download" size={18} /><span className="btn__label">Экспорт</span></Button>
            <Button className="btn--text-md" onClick={() => importRef.current?.click()} aria-label="Импортировать резервную копию" title="Импортировать резервную копию"><Icon name="upload" size={18} /><span className="btn__label">Импорт</span></Button>
            <Button variant="primary" className="btn--text-md" onClick={() => setEditor({})} aria-label="Добавить расход" title="Добавить расход"><Icon name="plus" size={18} /><span className="btn__label">Добавить</span></Button>
          </>
        )}
      />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container expenses">
            <input ref={importRef} className="visually-hidden" type="file" accept=".json,application/json" onChange={event => importData(event.target.files?.[0])} />
            {notice && <p className="expense-notice" role="status">{notice}</p>}
            {error && !editor && !budgetOpen && <p className="form-error" role="alert">{error}</p>}
            {loading ? <div className="loading"><span className="spinner" /><span>Загрузка расходов</span></div> : (
              <>
                <section className="expense-summary" aria-label="Расходы за последние месяцы">
                  {summaryMonths.map((item, index) => (
                    <button type="button" key={item.month} className={selectedMonth === item.month ? "expense-summary__card expense-summary__card--active" : "expense-summary__card"} onClick={() => setSelectedMonth(item.month)}>
                      <span>{index === 0 ? "Этот месяц" : index === 1 ? "Предыдущий месяц" : "Позапрошлый месяц"}</span>
                      <small>{monthLabel(item.month)}</small>
                      <strong>{formatMoney(item.total)}</strong>
                    </button>
                  ))}
                </section>

                <div className="expenses__layout">
                  <section className="expense-panel">
                    <header className="expense-panel__header">
                      <div><span>Расходы по категориям</span><h2>{monthLabel(selectedMonth)}</h2></div>
                      <select aria-label="Месяц для структуры расходов" value={selectedMonth} onChange={event => setSelectedMonth(event.target.value)}>
                        {months.map(month => <option key={month} value={month}>{monthLabel(month)}</option>)}
                      </select>
                    </header>
                    <div className="expense-panel__total"><span>Потрачено</span><strong>{formatMoney(expenseTotal(monthExpenses))}</strong></div>
                    <div className="expense-categories">
                      {categoryRows.map(row => {
                        const percent = row.budget > 0
                          ? Math.min(row.amount / row.budget * 100, 100)
                          : row.amount / maxCategoryAmount * 100;
                        const overBudget = row.budget > 0 && row.amount > row.budget;
                        const marker = overBudget ? Math.min(row.budget / row.amount * 100, 100) : 0;
                        const title = row.budget > 0
                          ? `${formatMoney(row.amount)} из ${formatMoney(row.budget)}`
                          : `${formatMoney(row.amount)} · бюджет не задан`;
                        return (
                          <button
                            type="button"
                            className={overBudget ? "expense-category expense-category--over" : "expense-category"}
                            key={row.category}
                            onClick={() => setSelectedCategory(row.category)}
                            aria-label={`Покупки категории ${row.category}`}
                            title={title}
                          >
                            <strong className="expense-category__name">{row.category}</strong>
                            <span className="expense-category__track">
                              <span style={{ "--expense-progress": `${percent}%` }} />
                              {overBudget && <i style={{ "--budget-marker": `${marker}%` }} />}
                            </span>
                            <span className="expense-category__amount">{formatMoney(row.amount)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {editor && (
        <ExpenseModal
          expense={editor.id ? editor : null}
          expenses={expenses}
          categories={categories}
          error={error}
          onSave={saveExpenses}
          onCancel={() => setEditor(null)}
          onAskDelete={() => {
            setDeleteId(editor.id);
            setEditor(null);
          }}
        />
      )}
      {historyOpen && (
        <ExpenseHistoryModal
          expenses={expenses}
          months={months}
          onEdit={expense => {
            setHistoryOpen(false);
            setEditor(expense);
          }}
          onDelete={setDeleteId}
          onCancel={() => setHistoryOpen(false)}
        />
      )}
      {budgetOpen && <BudgetModal categories={categories} budgets={budgets} expenses={expenses} error={error} onSave={saveBudgets} onCancel={() => setBudgetOpen(false)} />}
      {salaryOpen && <SalaryModal categories={categories} budgets={budgets} onCancel={() => setSalaryOpen(false)} />}
      {selectedCategory && <CategoryDetailsModal category={selectedCategory} month={selectedMonth} expenses={expenses} onCancel={() => setSelectedCategory(null)} />}
      {deleteId && (
        <ConfirmModal
          title="Удалить расход?"
          text="Запись исчезнет из истории и статистики. Это действие нельзя отменить."
          onConfirm={removeExpense}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </>
  );
}
