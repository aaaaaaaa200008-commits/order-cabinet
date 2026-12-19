// Расчёты по заявке. Здесь нет ничего про внешний вид, поэтому файл легко проверять тестами.

export const isPriced = (item) => item.lineTotalKopecks !== null;

// Показываем заявку такой, какой покупатель видит её на выбранном этапе.
// unmatched объясняет, что сейчас происходит с позицией, у которой нет предложения.
export function itemsAt(order, scenario) {
  return order.items.map((item) => {
    if (scenario.beforeMatching) {
      return {
        ...item,
        supplierName: null,
        supplierSku: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        state: 'waiting',
      };
    }
    return { ...item, state: isPriced(item) ? 'matched' : scenario.unmatched };
  });
}

// Итог считаем по строкам: позиция без цены не превращается в ноль, а не участвует в сумме.
export function summarize(items) {
  const priced = items.filter(isPriced);
  return {
    count: items.length,
    pricedCount: priced.length,
    openItems: items.filter((item) => !isPriced(item)),
    totalKopecks: priced.reduce((sum, item) => sum + item.lineTotalKopecks, 0),
  };
}

// Одинаковые сроки собираем вместе: «7 позиций: 2–3 рабочих дня»
export function shippingGroups(items) {
  const groups = new Map();
  for (const item of items) {
    if (item.shippingEta) groups.set(item.shippingEta, (groups.get(item.shippingEta) ?? 0) + 1);
  }
  return [...groups].map(([eta, count]) => ({ eta, count }));
}

// Проверяем, что данные не противоречат сами себе. Возвращаем список проблем.
export function findDataProblems(order) {
  const problems = [];
  for (const item of order.items) {
    if (isPriced(item) && item.quantity * item.unitPriceKopecks !== item.lineTotalKopecks) {
      problems.push(`Позиция ${item.id}: количество × цена не равно сумме`);
    }
  }
  const { totalKopecks, pricedCount, count } = summarize(order.items);
  if (totalKopecks !== order.totalKopecks) problems.push('Сумма строк не равна итогу заявки');
  if (pricedCount !== order.processedCount) problems.push('Не сходится число подобранных позиций');
  if (count !== order.totalCount) problems.push('Не сходится общее число позиций');
  return problems;
}
