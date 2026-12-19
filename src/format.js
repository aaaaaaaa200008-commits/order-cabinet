// Форматирование. Деньги хранятся целым числом копеек, чтобы не терять точность.

const NBSP = '\u00a0';

export function money(kopecks) {
  const hasKopecks = kopecks % 100 !== 0;
  const digits = hasKopecks ? 2 : 0;
  const text = (kopecks / 100).toLocaleString('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${text.replace(/\s/g, NBSP)}${NBSP}₽`;
}

// plural(9, ['позиция', 'позиции', 'позиций']) вернёт «9 позиций»
export function plural(n, [one, few, many]) {
  const tens = n % 100;
  const units = n % 10;
  let word = many;
  if (tens < 11 || tens > 14) {
    if (units === 1) word = one;
    else if (units >= 2 && units <= 4) word = few;
  }
  return `${n}${NBSP}${word}`;
}

export const positions = (n) => plural(n, ['позиция', 'позиции', 'позиций']);

// «2-3 рабочих дня» превращаем в «2–3 рабочих дня» (правильное тире в диапазоне)
export const range = (text) => text.replace(/(\d)-(\d)/g, '$1–$2');

// Не даём числу оторваться от единицы: «3 м», «3000 мм» остаются на одной строке
export const keepUnits = (text) => text.replace(/(\d) (мм|м)(?![а-яё])/g, `$1${NBSP}$2`);

// Данные попадают в HTML только через эту функцию
export function esc(value) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, (c) => map[c]);
}
