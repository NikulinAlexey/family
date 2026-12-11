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
import RefundModal from "./components/RefundModal.jsx";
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
  const [refundOpen, setRefundOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const importRef = useRef(null);
  const moreActionsRef = useRef(null);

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
    refresh()
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refresh]);

  useEffect(() => {
    if (!actionsOpen) return;
    const handlePointerDown = (event) => {
      if (!moreActionsRef.current?.contains(event.target))
        setActionsOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setActionsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [actionsOpen]);

  const budgets = useMemo(
    () =>
      Object.fromEntries(
        budgetItems.map((item) => [item.category, item.amount]),
      ),
    [budgetItems],
  );
  const categories = useMemo(() => {
    const custom = [
      ...new Set([
        ...expenses.map((item) => item.category),
        ...budgetItems.map((item) => item.category),
      ]),
    ]
      .filter((category) => !DEFAULT_CATEGORIES.includes(category))
      .sort((a, b) => a.localeCompare(b, "ru"));
    return [...DEFAULT_CATEGORIES, ...custom];
  }, [expenses, budgetItems]);
  const months = useMemo(() => {
    const values = new Set(expenses.map((expense) => expense.date.slice(0, 7)));
    values.add(currentMonthKey());
    return [...values].sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const saveExpenses = async (payloads) => {
    setError("");
    const items = Array.isArray(payloads) ? payloads : [payloads];
    try {
      await apiRequest(
        editor?.id
          ? `/families/${familyId}/expenses/${editor.id}`
          : items.length > 1
            ? `/families/${familyId}/expenses/batch`
            : `/families/${familyId}/expenses`,
        {
          method: editor?.id ? "PATCH" : "POST",
          body: editor?.id
            ? items[0]
            : items.length > 1
              ? { expenses: items }
              : items[0],
        },
      );
      await refresh();
      setEditor(null);
      setNotice(
        items.length > 1
          ? `Добавлено расходов: ${items.length}`
          : "Расход сохранён",
      );
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeExpense = async () => {
    try {
      await apiRequest(`/families/${familyId}/expenses/${deleteId}`, {
        method: "DELETE",
      });
      setDeleteId(null);
      await refresh();
      setNotice("Расход удалён");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const saveBudgets = async (values) => {
    setError("");
    try {
      await apiRequest(`/families/${familyId}/expenses-budgets`, {
        method: "PUT",
        body: { budgets: values },
      });
      await refresh();
      setBudgetOpen(false);
      setNotice("Бюджеты сохранены");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const exportData = () => {
    setActionsOpen(false);
    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      expenses: expenses.map((expense) => ({
        id: expense.external_id || expense.id,
        item: expense.item,
        category: expense.category,
        amount: expense.amount,
        date: expense.date,
        quantity: expense.quantity,
        unit: expense.unit,
      })),
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `расходы_резервная_копия_${localDateInput()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (file) => {
    if (!file) return;
    setError("");
    setNotice("");
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.expenses) || !data.expenses.length)
        throw new Error("В файле нет расходов");
      const result = await apiRequest(`/families/${familyId}/expenses/import`, {
        method: "POST",
        body: { expenses: data.expenses },
      });
      await refresh();
      setNotice(
        `Импорт завершён: добавлено ${result.inserted}, уже существовало ${result.existing}`,
      );
    } catch (requestError) {
      setError(requestError.message || "Не удалось прочитать резервную копию");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const summaryMonths = [0, -1, -2].map((offset) => {
    const month = shiftMonth(currentMonthKey(), offset);
    return {
      month,
      total: expenseTotal(
        expenses.filter((expense) => expense.date.startsWith(month)),
      ),
    };
  });
  const categoryRows = categories
    .map((category) => {
      const categoryExpenses = expenses.filter((expense) => expense.category === category);
      const amount = expenseTotal(
        categoryExpenses.filter((expense) => expense.date.startsWith(selectedMonth)),
      );
      const budget = Number(budgets[category] || 0);
      const firstMonth = categoryExpenses.map((expense) => expense.date.slice(0, 7)).sort()[0] || selectedMonth;
      const [selectedYear, selectedMonthNumber] = selectedMonth.split("-").map(Number);
      const [firstYear, firstMonthNumber] = firstMonth.split("-").map(Number);
      const monthsCount = Math.max(1, (selectedYear * 12 + selectedMonthNumber) - (firstYear * 12 + firstMonthNumber) + 1);
      const spentThroughMonth = expenseTotal(categoryExpenses.filter((expense) => expense.date.slice(0, 7) <= selectedMonth));
      const remaining = budget > 0 ? budget - amount : null;
      const totalRemaining = budget > 0 ? budget * monthsCount - spentThroughMonth : null;
      return { category, amount, budget, remaining, totalRemaining };
    })
    .sort(
      (a, b) =>
        b.amount - a.amount ||
        DEFAULT_CATEGORIES.indexOf(a.category) -
          DEFAULT_CATEGORIES.indexOf(b.category),
    );
  const maxCategoryAmount = Math.max(
    ...categoryRows.map((row) => row.amount),
    1,
  );

  return (
    <>
      <Header
        title="Расходы"
        className="header--many-actions"
        actions={
          <>
            <Button
              className="btn--text-md"
              onClick={() => setBudgetOpen(true)}
              aria-label="Настроить бюджеты"
              title="Настроить бюджеты"
            >
              <Icon name="activity" size={18} />
              <span className="btn__label">Бюджеты</span>
            </Button>
            <Button
              className="btn--text-md"
              onClick={() => setSalaryOpen(true)}
              aria-label="Расчёт зарплаты"
              title="Расчёт зарплаты"
            >
              <Icon name="calculator" size={18} />
              <span className="btn__label">Расчёт зарплаты</span>
            </Button>
            <Button
              className="btn--text-md"
              onClick={() => setRefundOpen(true)}
              aria-label="Возврат средств"
              title="Возврат средств"
            >
              <Icon name="refresh" size={18} />
              <span className="btn__label">Возврат</span>
            </Button>
            <Button
              className="btn--text-md"
              onClick={() => setHistoryOpen(true)}
              aria-label="История расходов"
              title="История расходов"
            >
              <Icon name="clock" size={18} />
              <span className="btn__label">История</span>
            </Button>
            <Button
              variant="primary"
              className="btn--text-md"
              onClick={() => setEditor({})}
              aria-label="Добавить расход"
              title="Добавить расход"
            >
              <Icon name="plus" size={18} />
              <span className="btn__label">Добавить</span>
            </Button>
            <div className="expenses-actions__more" ref={moreActionsRef}>
              <Button
                className="expenses-actions__more-toggle"
                isSquare
                variant="ghost"
                aria-label="Экспорт и импорт"
                title="Экспорт и импорт"
                aria-haspopup="menu"
                aria-expanded={actionsOpen}
                aria-controls="expenses-backup-menu"
                onClick={() => setActionsOpen((current) => !current)}
              >
                <Icon name="more-horizontal" size={22} />
              </Button>
              {actionsOpen && (
                <div
                  className="expenses-actions__menu"
                  id="expenses-backup-menu"
                  role="menu"
                  aria-label="Резервная копия"
                >
                  <Button
                    className="expenses-actions__menu-item"
                    variant="ghost"
                    role="menuitem"
                    onClick={() => {
                      setActionsOpen(false);
                      importRef.current?.click();
                    }}
                  >
                    <Icon name="upload" size={18} />
                    <span className="expenses-actions__menu-label">Импорт</span>
                  </Button>
                  <Button
                    className="expenses-actions__menu-item"
                    variant="ghost"
                    role="menuitem"
                    onClick={exportData}
                  >
                    <Icon name="download" size={18} />
                    <span className="expenses-actions__menu-label">
                      Экспорт
                    </span>
                  </Button>
                </div>
              )}
            </div>
          </>
        }
      />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container expenses">
            <input
              ref={importRef}
              className="visually-hidden"
              type="file"
              accept=".json,application/json"
              onChange={(event) => importData(event.target.files?.[0])}
            />
            {notice && (
              <p className="expense-notice" role="status">
                {notice}
              </p>
            )}
            {error && !editor && !budgetOpen && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {loading ? (
              <div className="loading">
                <span className="spinner" />
                <span className="loading__text">Загрузка расходов</span>
              </div>
            ) : (
              <>
                <section
                  className="expense-summary"
                  aria-label="Расходы за последние месяцы"
                >
                  {summaryMonths.map((item) => (
                    <button
                      type="button"
                      key={item.month}
                      className={
                        selectedMonth === item.month
                          ? "expense-summary__card expense-summary__card--active"
                          : "expense-summary__card"
                      }
                      onClick={() => setSelectedMonth(item.month)}
                    >
                      <span className="expense-summary__label">
                        {monthLabel(item.month)}
                      </span>
                      <strong className="expense-summary__amount">
                        {formatMoney(item.total)}
                      </strong>
                    </button>
                  ))}
                </section>

                <div className="expenses__layout">
                  <section className="expense-panel">
                    <header className="expense-panel__header">
                      <select
                        className="form-select expense-panel__month-select"
                        aria-label="Месяц для структуры расходов"
                        value={selectedMonth}
                        onChange={(event) =>
                          setSelectedMonth(event.target.value)
                        }
                      >
                        {months.map((month) => (
                          <option
                            className="form-select__option"
                            key={month}
                            value={month}
                          >
                            {monthLabel(month)}
                          </option>
                        ))}
                      </select>
                    </header>
                    <div className="expense-categories">
                      <div className="expense-categories__header" aria-hidden="true">
                        <span>Категория</span>
                        <span className="expense-categories__track-heading" />
                        <span>Потрачено</span>
                        <span>Осталось</span>
                        <span>Общий остаток</span>
                      </div>
                      {categoryRows.map((row) => {
                        const percent =
                          row.budget > 0
                            ? Math.min((row.amount / row.budget) * 100, 100)
                            : (row.amount / maxCategoryAmount) * 100;
                        const overBudget =
                          row.budget > 0 && row.amount > row.budget;
                        const remaining = row.remaining;
                        const marker = overBudget
                          ? Math.min((row.budget / row.amount) * 100, 100)
                          : 0;
                        const title =
                          row.budget > 0
                            ? `${formatMoney(row.amount)} из ${formatMoney(row.budget)}`
                            : `${formatMoney(row.amount)} · бюджет не задан`;
                        return (
                          <button
                            type="button"
                            className={
                              overBudget
                                ? "expense-category expense-category--over"
                                : "expense-category"
                            }
                            key={row.category}
                            onClick={() => setSelectedCategory(row.category)}
                            aria-label={`Покупки категории ${row.category}`}
                            title={title}
                          >
                            <strong className="expense-category__name">
                              {row.category}
                            </strong>
                            <span className="expense-category__amount">
                              {formatMoney(row.amount)}
                            </span>
                            <span className={remaining !== null && remaining < 0 ? "expense-category__remaining expense-category__remaining--negative" : "expense-category__remaining"}>
                              {remaining === null ? "—" : formatMoney(remaining)}
                            </span>
                            <span className={row.totalRemaining !== null && row.totalRemaining < 0 ? "expense-category__total-remaining expense-category__remaining--negative" : "expense-category__total-remaining"}>
                              {row.totalRemaining === null ? "—" : formatMoney(row.totalRemaining)}
                            </span>
                            <span className="expense-category__track">
                              <span
                                className="expense-category__progress"
                                style={{ "--expense-progress": `${percent}%` }}
                              />
                              {overBudget && (
                                <i
                                  className="expense-category__budget-marker"
                                  style={{ "--budget-marker": `${marker}%` }}
                                />
                              )}
                            </span>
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
          onEdit={(expense) => {
            setHistoryOpen(false);
            setEditor(expense);
          }}
          onDelete={setDeleteId}
          onCancel={() => setHistoryOpen(false)}
        />
      )}
      {budgetOpen && (
        <BudgetModal
          categories={categories}
          budgets={budgets}
          expenses={expenses}
          error={error}
          onSave={saveBudgets}
          onCancel={() => setBudgetOpen(false)}
        />
      )}
      {salaryOpen && (
        <SalaryModal
          categories={categories}
          budgets={budgets}
          onCancel={() => setSalaryOpen(false)}
        />
      )}
      {refundOpen && (
        <RefundModal
          expenses={expenses}
          categories={categories}
          onCancel={() => setRefundOpen(false)}
        />
      )}
      {selectedCategory && (
        <CategoryDetailsModal
          category={selectedCategory}
          month={selectedMonth}
          expenses={expenses}
          onCancel={() => setSelectedCategory(null)}
        />
      )}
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
