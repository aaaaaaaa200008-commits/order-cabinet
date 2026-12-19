// Превращает заявку и сценарий в HTML. Сам ничего не решает и не считает.

import { esc, keepUnits, money, positions, range } from './format.js';
import { PAYMENT, STAGES } from './scenarios.js';

const OPEN_ITEM = {
  waiting: { title: 'Ещё не подбирали', text: 'Цена появится после подбора' },
  searching: { title: 'Подбираем товар', text: 'Цена и срок пока неизвестны' },
  notFound: { title: 'Не нашли подходящий товар', text: 'Решите, заказывать ли без него' },
  excluded: { title: 'Не входит в заказ', text: 'Вы согласовали заказ без этой позиции' },
};

// Доля заполнения участка трубы: пройден, идёт сейчас или впереди
function fillOf(index, scenario, summary) {
  if (index < scenario.stage || scenario.finished) return 1;
  if (index > scenario.stage) return 0;
  return scenario.id === 'matching' ? summary.pricedCount / summary.count : 0.5;
}

function progress({ scenario, summary }) {
  const steps = STAGES.map((name, index) => {
    const current = index === scenario.stage && !scenario.finished;
    const done = index < scenario.stage || scenario.finished;
    const state = done ? 'done' : current ? 'current' : 'next';
    const note = { done: 'Готово', current: 'Сейчас', next: 'Впереди' }[state];
    return `
      <li class="pipe__step is-${state}" ${current ? 'aria-current="step"' : ''}>
        <span class="pipe__tube" aria-hidden="true"><span style="--fill:${fillOf(index, scenario, summary)}"></span></span>
        <span class="pipe__name">${name}</span>
        <span class="pipe__note">${note}</span>
      </li>`;
  });
  return `<ol class="pipe" aria-label="Ход обработки заявки">${steps.join('')}</ol>`;
}

const invoiceLink = (order, className) => `
  <a class="${className}" href="assets/${esc(order.invoice.filename)}" download="Счёт ${esc(order.invoice.number)}.pdf">
    Скачать счёт (PDF)
  </a>`;

function actions(view) {
  const { scenario, order } = view;
  if (scenario.needsInvoice) return `<div class="actions">${invoiceLink(order, 'button')}</div>`;
  if (!scenario.actions) return '';
  const buttons = scenario.actions.map(
    (a) => `<button type="button" class="button ${a.primary ? '' : 'button--quiet'}" data-go="${a.to}">${a.label(view)}</button>`,
  );
  return `<div class="actions">${buttons.join('')}</div>`;
}

function status(view) {
  const { scenario, order } = view;
  const needsBuyer = Boolean(scenario.actions || scenario.needsInvoice);
  return `
    <section class="status" aria-labelledby="status-title">
      <p class="status__order">Заявка № ${esc(order.number)}, ${esc(order.payer.name)}</p>
      <h1 id="status-title" tabindex="-1">${esc(scenario.title(view))}</h1>
      <p class="status__text">${esc(scenario.text(view))}</p>
      ${actions(view)}
      ${progress(view)}
      <dl class="status__facts">
        <div class="${needsBuyer ? 'is-needed' : ''}">
          <dt>Что нужно от вас</dt>
          <dd>${scenario.actions ? 'Принять решение по предложению' : scenario.needsInvoice ? 'Оплатить счёт' : 'Пока ничего'}</dd>
        </div>
        <div><dt>Что дальше</dt><dd>${esc(scenario.next)}</dd></div>
      </dl>
    </section>`;
}

function totalNote({ scenario, summary }) {
  if (summary.pricedCount === 0) return 'Посчитаем, когда подберём товары.';
  const scope = `За ${summary.pricedCount} из ${positions(summary.count)}.`;
  if (scenario.unmatched === 'searching') {
    return `${scope} Это не окончательный итог: сумма вырастет, если подберём оставшуюся позицию.`;
  }
  if (scenario.unmatched === 'notFound') {
    return `${scope} Сумма не изменится, если вы согласуете заказ без ненайденной позиции.`;
  }
  return `${scope} Итог согласован.`;
}

function side(view) {
  const { order, scenario, summary } = view;
  const payment = PAYMENT[scenario.payment];
  const { payer, invoice } = order;
  const hasInvoice = scenario.payment !== 'notReady';
  const totalTitle = scenario.unmatched === 'searching' ? 'Предварительный итог' : 'Итог';
  return `
    <aside class="side" aria-label="Стоимость, счёт и реквизиты">
      <section class="bill">
        <h2>${totalTitle}</h2>
        <p class="bill__sum">${summary.pricedCount ? money(summary.totalKopecks) : 'Пока не рассчитан'}</p>
        <p>${totalNote(view)}</p>
        <div class="bill__pay">
          <h2>Оплата</h2>
          <p class="pay pay--${scenario.payment}">${payment.label}</p>
          <p>${payment.hint}</p>
          ${hasInvoice ? `
            ${invoiceLink(order, scenario.needsInvoice ? 'button button--wide' : 'button button--quiet button--wide')}
            <p class="small">Счёт ${esc(invoice.number)} на ${money(summary.totalKopecks)}. Учебный, не для реальных платежей.</p>` : ''}
        </div>
      </section>
      <details class="payer" open>
        <summary>Плательщик</summary>
        <dl>
          <div><dt>Организация</dt><dd>${esc(payer.name)}</dd></div>
          <div><dt>ИНН</dt><dd>${esc(payer.inn)}</dd></div>
          <div><dt>КПП</dt><dd>${esc(payer.kpp)}</dd></div>
          <div><dt>Адрес</dt><dd>${esc(payer.address)}</dd></div>
          <div><dt>Почта</dt><dd>${esc(payer.email)}</dd></div>
        </dl>
      </details>
    </aside>`;
}

function row(item) {
  const quantity = `${item.quantity}\u00a0${esc(item.unit)}`;
  const requested = `
    <td role="cell" class="c-num">${item.id}</td>
    <td role="cell" class="c-asked"><span class="cell-label">Вы запросили</span>${esc(keepUnits(item.clientName))}</td>`;

  if (item.state !== 'matched') {
    const open = OPEN_ITEM[item.state];
    return `
      <tr role="row" class="is-open is-${item.state}" id="item-${item.id}">
        ${requested}
        <td role="cell" class="c-offer"><span class="cell-label">Мы предлагаем</span>
          <strong>${open.title}</strong><span class="sub">${open.text}</span></td>
        <td role="cell" class="c-qty"><span class="cell-label">Количество</span>${quantity}</td>
        <td role="cell" class="c-price"><span class="cell-label">Цена</span><span class="none">Нет цены</span></td>
        <td role="cell" class="c-sum"><span class="cell-label">Сумма</span><span class="none">Не в итоге</span></td>
      </tr>`;
  }
  return `
    <tr role="row" id="item-${item.id}">
      ${requested}
      <td role="cell" class="c-offer"><span class="cell-label">Мы предлагаем</span>
        <strong>${esc(keepUnits(item.supplierName))}</strong>
        <span class="sub">Отгрузка: ${esc(range(item.shippingEta))}</span>
        <span class="sub">Артикул ${esc(item.supplierSku)}</span></td>
      <td role="cell" class="c-qty"><span class="cell-label">Количество</span>${quantity}</td>
      <td role="cell" class="c-price"><span class="cell-label">Цена за ${esc(item.unit)}</span>${money(item.unitPriceKopecks)}</td>
      <td role="cell" class="c-sum"><span class="cell-label">Сумма</span>${money(item.lineTotalKopecks)}</td>
    </tr>`;
}

function goods({ items, summary }) {
  const hint = summary.pricedCount
    ? `<p class="goods__hint">Названия у вас и у поставщика могут отличаться. Например, Ду110 и DN110 обозначают один диаметр, а 3 м и 3000 мм одну длину.</p>`
    : '';
  // Роли указаны явно: на телефоне таблица показана карточками, и без них программа чтения с экрана теряет структуру.
  return `
    <section class="goods" aria-labelledby="goods-title">
      <h2 id="goods-title">Товары в заявке</h2>
      ${hint}
      <table role="table" aria-labelledby="goods-title">
        <thead role="rowgroup"><tr role="row">
          <th role="columnheader" scope="col" class="c-num">№</th>
          <th role="columnheader" scope="col">Вы запросили</th>
          <th role="columnheader" scope="col">Мы предлагаем</th>
          <th role="columnheader" scope="col" class="c-qty">Кол-во</th>
          <th role="columnheader" scope="col" class="c-price">Цена</th>
          <th role="columnheader" scope="col" class="c-sum">Сумма</th>
        </tr></thead>
        <tbody role="rowgroup">${items.map(row).join('')}</tbody>
      </table>
    </section>`;
}

export const renderPage = (view) => `${status(view)}<div class="columns">${side(view)}${goods(view)}</div>`;

export const renderError = () => `
  <section class="status">
    <h1>Не получилось загрузить заявку</h1>
    <p class="status__text">Проверьте интернет и обновите страницу.</p>
    <div class="actions"><button type="button" class="button" data-reload>Обновить страницу</button></div>
  </section>`;
