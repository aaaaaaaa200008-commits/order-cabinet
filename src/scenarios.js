// Статусы глазами покупателя.
//
// Обработка заявки (STAGES) и оплата (PAYMENT) живут отдельно: заявка может быть согласована,
// но ещё не оплачена. Сценарий соединяет этап обработки, состояние оплаты и тексты.

import { positions, range } from './format.js';
import { shippingGroups } from './order.js';

export const STAGES = ['Заявка получена', 'Подбор товаров', 'Ваше решение', 'Подготовка к отгрузке', 'Отгрузка'];

export const PAYMENT = {
  notReady: { label: 'Счёта пока нет', hint: 'Счёт появится, когда подберём товары.' },
  early: { label: 'Не оплачен', hint: 'Сейчас платить не нужно. Оплата понадобится, когда вы согласуете заказ.' },
  due: { label: 'Ждёт оплаты', hint: 'Срок отгрузки начнём считать после оплаты.' },
  paid: { label: 'Оплачен', hint: 'Оплата получена.' },
};

const openNames = ({ openItems }) => openItems.map((item) => item.clientName).join(', ');

const shippingText = (items) =>
  shippingGroups(items)
    .map(({ eta, count }) => `${positions(count)}: ${range(eta)}`)
    .join('. ');

export const SCENARIOS = [
  {
    id: 'received',
    option: 'Заявка получена',
    stage: 0,
    payment: 'notReady',
    beforeMatching: true,
    title: () => 'Заявку получили, начинаем подбор',
    text: ({ summary }) => `В списке ${positions(summary.count)}. Товары и цены появятся здесь по мере подбора.`,
    next: 'Подберём товары поставщиков и рассчитаем стоимость.',
  },
  {
    id: 'matching',
    option: 'Идёт подбор (учебные данные)',
    stage: 1,
    payment: 'early',
    unmatched: 'searching',
    title: ({ summary }) => `Подобрали ${summary.pricedCount} из ${positions(summary.count)}`,
    text: ({ summary }) => `Ещё ищем: ${openNames(summary)}. Остальные товары, цены и сроки уже можно посмотреть.`,
    next: 'Закончим подбор и попросим вас проверить предложение.',
  },
  {
    id: 'decision',
    option: 'Нужно решение покупателя',
    stage: 2,
    payment: 'early',
    unmatched: 'notFound',
    title: () => 'Проверьте предложение',
    text: ({ summary }) =>
      `Подобрали ${summary.pricedCount} из ${positions(summary.count)}. Не нашли: ${openNames(summary)}. ` +
      'Можно заказать без этой позиции или поручить нам искать дальше.',
    next: 'После согласования оплатите счёт, и мы начнём готовить отгрузку.',
    actions: [
      { label: ({ summary }) => `Согласовать ${positions(summary.pricedCount)}`, to: 'payment', primary: true },
      { label: () => 'Искать дальше', to: 'matching' },
    ],
  },
  {
    id: 'payment',
    option: 'Согласовано, ждёт оплаты',
    stage: 3,
    payment: 'due',
    unmatched: 'excluded',
    title: () => 'Заказ согласован, ждём оплату',
    text: () => 'Скачайте счёт и оплатите его. Отгрузку начнём готовить сразу после оплаты.',
    next: 'Получим оплату и подготовим товары к отгрузке.',
    needsInvoice: true,
  },
  {
    id: 'paid',
    option: 'Оплачено, готовим отгрузку',
    stage: 3,
    payment: 'paid',
    unmatched: 'excluded',
    title: () => 'Оплату получили, готовим отгрузку',
    text: ({ items }) => `Сроки отгрузки. ${shippingText(items)}.`,
    next: 'Отгрузим товары и обновим статус на этой странице.',
  },
  {
    id: 'shipped',
    option: 'Заказ отгружен',
    stage: 4,
    payment: 'paid',
    unmatched: 'excluded',
    finished: true,
    title: () => 'Заказ отгружен',
    text: ({ summary }) => `Отгрузили все согласованные товары: ${positions(summary.pricedCount)}.`,
    next: 'При получении сверьте количество со списком ниже.',
  },
];

export const DEFAULT_SCENARIO = 'matching';

export const findScenario = (id) =>
  SCENARIOS.find((s) => s.id === id) ?? SCENARIOS.find((s) => s.id === DEFAULT_SCENARIO);
