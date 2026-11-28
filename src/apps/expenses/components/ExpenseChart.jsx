import { currentMonthKey, expenseTotal, formatMoney, shiftMonth } from "../expenseUtils.js";

const WIDTH = 800;
const HEIGHT = 260;
const LEFT = 76;
const RIGHT = 20;
const TOP = 20;
const BOTTOM = 44;
const CHART_WIDTH = WIDTH - LEFT - RIGHT;
const CHART_HEIGHT = HEIGHT - TOP - BOTTOM;

function compactMoney(value) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} млн`;
  if (value >= 1000) return `${Math.round(value / 1000)} тыс.`;
  return String(Math.round(value));
}

export default function ExpenseChart({ expenses, category, budget }) {
  const current = currentMonthKey();
  const months = Array.from({ length: 8 }, (_, index) => shiftMonth(current, index - 7));
  const values = months.map(month => expenseTotal(expenses.filter(expense => expense.date.startsWith(month) && (category === "all" || expense.category === category))));
  const max = Math.max(...values, budget, 1) * 1.12;
  const step = CHART_WIDTH / months.length;
  const barWidth = Math.min(52, step * 0.58);
  const budgetY = budget > 0 ? TOP + CHART_HEIGHT - budget / max * CHART_HEIGHT : null;

  return (
    <div className="expense-chart">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={category === "all" ? "Общие расходы за последние восемь месяцев" : `Расходы по категории ${category} за восемь месяцев`}>
        {[0, 1, 2, 3, 4].map(line => {
          const value = max * (4 - line) / 4;
          const y = TOP + CHART_HEIGHT * line / 4;
          return (
            <g key={line}>
              <line className="expense-chart__grid" x1={LEFT} x2={WIDTH - RIGHT} y1={y} y2={y} />
              <text className="expense-chart__axis" x={LEFT - 10} y={y + 4} textAnchor="end">{compactMoney(value)}</text>
            </g>
          );
        })}
        {months.map((month, index) => {
          const height = values[index] / max * CHART_HEIGHT;
          const x = LEFT + step * index + (step - barWidth) / 2;
          return (
            <g key={month}>
              <rect className="expense-chart__bar" x={x} y={TOP + CHART_HEIGHT - height} width={barWidth} height={height} rx="5">
                <title>{month}: {formatMoney(values[index])}</title>
              </rect>
              <text className="expense-chart__month" x={x + barWidth / 2} y={HEIGHT - 14} textAnchor="middle">
                {new Intl.DateTimeFormat("ru-RU", { month: "short" }).format(new Date(`${month}-01T12:00:00`)).replace(".", "")}
              </text>
            </g>
          );
        })}
        {budgetY !== null && (
          <g>
            <line className="expense-chart__budget" x1={LEFT} x2={WIDTH - RIGHT} y1={budgetY} y2={budgetY} />
            <text className="expense-chart__budget-label" x={LEFT + 8} y={Math.max(14, budgetY - 8)}>Бюджет {formatMoney(budget)}</text>
          </g>
        )}
      </svg>
      <div className="expense-chart__legend"><span>Расходы по месяцам</span>{budget > 0 && <span>Бюджет</span>}</div>
    </div>
  );
}
