import { useMemo, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import { formatMoney } from "../expenseUtils.js";
import { calculateSalary } from "../budgetUtils.js";
import SeparateSalaryModal from "./SeparateSalaryModal.jsx";

function downloadCalculation(result) {
  if (!result) return;
  const width = 1400;
  const margin = 56;
  const gap = 20;
  const columnWidth = (width - margin * 2 - gap) / 2;
  const rowHeights = result.pockets.map(pocket => 92 + pocket.categories.length * 34);
  let height = 300;
  for (let row = 0; row < Math.ceil(rowHeights.length / 2); row += 1) {
    height += Math.max(rowHeights[row * 2] || 0, rowHeights[row * 2 + 1] || 0) + gap;
  }
  height += 150;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const styles = getComputedStyle(document.documentElement);
  const color = name => styles.getPropertyValue(name).trim();
  const fill = value => { context.fillStyle = value; };
  const text = (value, x, y, size = 20, weight = 500, align = "left") => {
    context.font = `${weight} ${size}px Jost, sans-serif`;
    context.textAlign = align;
    context.fillText(value, x, y);
  };
  const card = (x, y, w, h, radius = 18) => {
    context.beginPath();
    context.roundRect(x, y, w, h, radius);
    context.fill();
  };

  fill(color("--color-surface-page"));
  context.fillRect(0, 0, width, height);
  fill(color("--color-text-heading"));
  text("Расчёт зарплаты", margin, 78, 54, 800);
  fill(color("--color-text-secondary"));
  text("Распределение по семейным счетам", margin, 118, 22);
  fill(color("--color-surface-card"));
  card(margin, 148, width - margin * 2, 100);
  fill(color("--color-text-secondary"));
  text("Сумма получки", margin + 28, 184, 18, 600);
  fill(color("--color-text-heading"));
  text(formatMoney(result.salary), margin + 28, 230, 38, 800);

  let y = 286;
  const drawPocket = (pocket, index, column) => {
    const x = margin + column * (columnWidth + gap);
    const cardHeight = rowHeights[index];
    fill(color("--color-surface-card"));
    card(x, y, columnWidth, cardHeight);
    fill(color("--color-text-heading"));
    text(pocket.name, x + 22, y + 38, 26, 700);
    text(formatMoney(pocket.total), x + columnWidth - 22, y + 38, 24, 700, "right");
    pocket.categories.forEach((category, categoryIndex) => {
      const lineY = y + 82 + categoryIndex * 34;
      fill(color("--color-text-secondary"));
      text(`${category.name} · ${category.share.toFixed(1).replace(".", ",")}%`, x + 22, lineY, 16);
      fill(color("--color-text-heading"));
      text(formatMoney(category.amount), x + columnWidth - 22, lineY, 17, 700, "right");
    });
  };
  for (let row = 0; row < Math.ceil(result.pockets.length / 2); row += 1) {
    const leftIndex = row * 2;
    drawPocket(result.pockets[leftIndex], leftIndex, 0);
    if (result.pockets[leftIndex + 1]) drawPocket(result.pockets[leftIndex + 1], leftIndex + 1, 1);
    y += Math.max(rowHeights[leftIndex] || 0, rowHeights[leftIndex + 1] || 0) + gap;
  }

  const finalY = height - 122;
  fill(color("--color-surface-accent-soft"));
  card(margin, finalY, width - margin - 26, 86);
  fill(color("--color-text-heading"));
  text("Перевести на другой банк", margin + 26, finalY + 52, 25, 800);
  text(formatMoney(result.transferTotal), width - margin - 26, finalY + 54, 34, 800, "right");

  canvas.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = "raschet-zarplaty.png";
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

export default function SalaryModal({ categories, budgets, error, onDistribute, onDistributeSeparate, onCancel }) {
  const [salary, setSalary] = useState("");
  const [distributing, setDistributing] = useState(false);
  const [separateOpen, setSeparateOpen] = useState(false);
  const result = useMemo(() => calculateSalary(salary, categories, budgets), [salary, categories, budgets]);
  const hasBudget = Object.values(budgets).some(value => Number(value) > 0);

  return (
    <Modal
      title="Расчёт зарплаты"
      onClose={onCancel}
      className="modal--salary"
      footer={(
        <>
          <Button onClick={onCancel}>Закрыть</Button>
          <Button onClick={() => setSeparateOpen(true)}>Добавить отдельно</Button>
          <Button disabled={!result || distributing} onClick={() => downloadCalculation(result)}><Icon name="download" size={18} />Скачать PNG</Button>
          <Button variant="primary" disabled={!result || distributing} onClick={async () => {
            setDistributing(true);
            await onDistribute(result);
            setDistributing(false);
          }}>{distributing ? "Распределение…" : "Распределить зарплату"}</Button>
        </>
      )}
    >
      <label className="form-label">
        Сумма получки
        <input className="form-input" type="number" min="0" step="1" inputMode="numeric" autoFocus placeholder="Например, 100000" value={salary} onChange={event => setSalary(event.target.value)} />
      </label>
      {!hasBudget && <p className="form-hint">Сначала задайте хотя бы один бюджет категории.</p>}
      {result ? (
        <>
          <p className="salary-hint">Распределено пропорционально бюджетам: {formatMoney(result.budgetTotal)}.</p>
          <div className="salary-pockets">
            {result.pockets.map(pocket => (
              <section className="salary-pocket" key={pocket.name}>
                <header className="salary-pocket__header"><strong className="salary-pocket__title">{pocket.name}</strong><span className="salary-pocket__total">{formatMoney(pocket.total)}</span></header>
                {pocket.categories.map(category => (
                  <div className="salary-pocket__row" key={category.name}><span className="salary-pocket__category">{category.name}<small className="salary-pocket__share">{category.share.toFixed(1).replace(".", ",")}%</small></span><strong className="salary-pocket__amount">{formatMoney(category.amount)}</strong></div>
                ))}
              </section>
            ))}
          </div>
          <div className="salary-transfer"><span className="salary-transfer__label">Перевести на другой банк<small className="salary-transfer__note">Кроме счетов «Основное», «Леша» и «Накопления»</small></span><strong className="salary-transfer__amount">{formatMoney(result.transferTotal)}</strong></div>
        </>
      ) : <p className="empty">Введите сумму, чтобы увидеть распределение</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {separateOpen && (
        <SeparateSalaryModal
          categories={categories}
          budgets={budgets}
          error={error}
          onDistribute={onDistributeSeparate}
          onCancel={() => setSeparateOpen(false)}
        />
      )}
    </Modal>
  );
}
