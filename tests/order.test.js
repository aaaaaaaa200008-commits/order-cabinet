import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { esc, keepUnits, money, plural } from '../src/format.js';
import { findDataProblems, itemsAt, shippingGroups, summarize } from '../src/order.js';
import { renderPage } from '../src/render.js';
import { PAYMENT, SCENARIOS, STAGES, findScenario } from '../src/scenarios.js';

const order = JSON.parse(readFileSync(new URL('../data/order.json', import.meta.url)));
const viewOf = (id) => {
  const scenario = findScenario(id);
  const items = itemsAt(order, scenario);
  return { order, scenario, items, summary: summarize(items) };
};

test('учебные данные не противоречат сами себе', () => {
  assert.deepEqual(findDataProblems(order), []);
});

test('итог по девяти позициям равен 131 786 ₽', () => {
  const { summary } = viewOf('matching');
  assert.equal(summary.totalKopecks, 13178600);
  assert.equal(summary.pricedCount, 9);
  assert.equal(money(summary.totalKopecks), '131\u00a0786\u00a0₽');
});

test('ошибка в сумме строки обнаруживается', () => {
  const broken = structuredClone(order);
  broken.items[0].lineTotalKopecks += 100;
  assert.equal(findDataProblems(broken).length, 2);
});

test('позиция без предложения не показана с нулевой ценой', () => {
  const html = renderPage(viewOf('matching'));
  const row = html.slice(html.indexOf('id="item-10"'));
  assert.match(row, /Подбираем товар/);
  assert.match(row, /Нет цены/);
  assert.doesNotMatch(row, /₽/);
});

test('до подбора нет ни цен, ни счёта', () => {
  const html = renderPage(viewOf('received'));
  assert.doesNotMatch(html, /₽|\.pdf/);
});

test('у каждого сценария есть этап, оплата и рабочие переходы', () => {
  for (const s of SCENARIOS) {
    assert.ok(STAGES[s.stage], s.id);
    assert.ok(PAYMENT[s.payment], s.id);
    for (const a of s.actions ?? []) assert.equal(findScenario(a.to).id, a.to);
    assert.doesNotMatch(renderPage(viewOf(s.id)), /undefined|null|NaN/, s.id);
  }
});

test('неизвестный этап в адресе открывает учебное состояние', () => {
  assert.equal(findScenario('что-то').id, 'matching');
  assert.equal(findScenario(null).id, 'matching');
});

test('сроки группируются, текст склоняется и экранируется', () => {
  assert.deepEqual(shippingGroups(order.items).map((g) => g.count), [7, 2]);
  const forms = ['позиция', 'позиции', 'позиций'];
  assert.equal(plural(1, forms), '1\u00a0позиция');
  assert.equal(plural(12, forms), '12\u00a0позиций');
  assert.equal(plural(22, forms), '22\u00a0позиции');
  assert.equal(keepUnits('Труба, 3 м'), 'Труба, 3\u00a0м');
  assert.equal(esc('<b>"'), '&lt;b&gt;&quot;');
});
