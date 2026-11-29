import { normalizeItem } from "./expenseUtils.js";

export function guessReceiptCategory(item, expenses) {
  const normalized = normalizeItem(item);
  const previous = expenses.find(expense => normalizeItem(expense.item) === normalized);
  if (previous) return previous.category;
  const value = item.toLocaleLowerCase("ru-RU");
  const rules = [
    [/молок|хлеб|сыр|мяс|куриц|овощ|фрукт|яйц|круп|макарон|йогурт|масл|рыб|колбас|сметан|кефир|творог|кофе|чай|сахар/, "Продукты питания"],
    [/шампун|крем|космет|помад|тушь|маск|гель для душ|зубн.*паст|дезодорант/, "Уход-косметика"],
    [/корм|наполнител|кошач/, "Кошки"],
    [/пиво|чипс|шоколад|конфет|печень|морожен|газиров|кола/, "Вредности"],
    [/порош|моющ|губк|салфет|туалетн.*бумаг|пакет мусор/, "Бытовые товары"],
    [/бензин|топлив|парковк/, "Машина"],
    [/ремонт|обслужив|диагност|установк|настройк|услуг/, "Услуги"],
  ];
  return (rules.find(([pattern]) => pattern.test(value)) || [null, "Прочее"])[1];
}

export function parseReceiptText(text, expenses) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const items = [];
  for (const line of lines) {
    if (/^(итого|сумма|наличн|карта|сдача|скидка|ндс|кассир|чек|покупок|спасибо|к оплате)/i.test(line)) continue;
    const match = line.match(/^(.{2,}?)\s+(\d+(?:[,.]\d{1,3})?)\s*(кг|г|л|мл|шт|x|х)?\s*[xх×]?\s*(\d+[,.]\d{2})\s*(?:₽|р|руб)?$/i)
      || line.match(/^(.{2,}?)\s+(\d+[,.]\d{2})\s*(?:₽|р|руб)?$/i);
    if (!match) continue;
    const item = match[1].replace(/^\d+[.)]?\s*/, "").trim();
    if (!/[а-яa-z]/i.test(item)) continue;
    let quantity = 1;
    let unit = "шт";
    let amount;
    if (match.length > 4 && match[4]) {
      quantity = Number(String(match[2]).replace(",", ".")) || 1;
      const sourceUnit = (match[3] || "").toLowerCase();
      unit = /кг|г/.test(sourceUnit) ? "кг" : /л|мл/.test(sourceUnit) ? "л" : "шт";
      amount = Number(String(match[4]).replace(",", "."));
    } else {
      amount = Number(String(match[2]).replace(",", "."));
    }
    if (amount > 0 && amount < 1000000) {
      items.push({
        item: item.slice(0, 120),
        category: guessReceiptCategory(item, expenses),
        amount,
        quantity,
        unit,
      });
    }
  }
  return items;
}

export function extractReceiptDate(text) {
  const match = text.match(/(\d{2})[./-](\d{2})[./-](\d{2,4})/);
  if (!match) return null;
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  const candidate = `${year}-${match[2]}-${match[1]}`;
  const date = new Date(`${candidate}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : candidate;
}
