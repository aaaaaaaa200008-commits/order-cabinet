// Точка входа: загружает заявку, хранит выбранный этап и перерисовывает страницу.

import { findDataProblems, itemsAt, summarize } from './order.js';
import { renderError, renderPage } from './render.js';
import { SCENARIOS, findScenario } from './scenarios.js';

const main = document.querySelector('#main');
const select = document.querySelector('#scenario');
const nextButton = document.querySelector('#next-scenario');
const announcer = document.querySelector('#announcer');

let order;

// Этап хранится в адресе (?stage=payment), поэтому на любой из них можно дать ссылку.
const stageFromUrl = () => new URLSearchParams(location.search).get('stage');

function show(id, { moveFocus = false } = {}) {
  const scenario = findScenario(id);
  const items = itemsAt(order, scenario);
  const view = { order, scenario, items, summary: summarize(items) };

  main.innerHTML = renderPage(view);
  // На телефоне реквизиты свёрнуты, чтобы товары были ближе
  main.querySelector('.payer').open = !matchMedia('(max-width: 44rem)').matches;
  select.value = scenario.id;
  nextButton.disabled = scenario === SCENARIOS.at(-1);

  const title = main.querySelector('#status-title');
  if (moveFocus) title.focus();
  else announcer.textContent = title.textContent;
}

function go(id, options) {
  const url = new URL(location.href);
  url.searchParams.set('stage', id);
  history.pushState(null, '', url);
  show(id, options);
}

async function start() {
  select.innerHTML = SCENARIOS.map((s, i) => `<option value="${s.id}">${i + 1}. ${s.option}</option>`).join('');
  try {
    const response = await fetch('data/order.json');
    if (!response.ok) throw new Error(`Сервер ответил ${response.status}`);
    order = await response.json();
  } catch (error) {
    console.error(error);
    select.disabled = true;
    nextButton.disabled = true;
    main.innerHTML = renderError();
    return;
  }
  findDataProblems(order).forEach((problem) => console.warn(problem));
  show(stageFromUrl());

  select.addEventListener('change', () => go(select.value));
  nextButton.addEventListener('click', () => {
    const index = SCENARIOS.findIndex((s) => s.id === select.value);
    go(SCENARIOS[index + 1].id);
  });
  window.addEventListener('popstate', () => show(stageFromUrl()));
}

main.addEventListener('click', (event) => {
  const target = event.target.closest('[data-go]');
  if (target) go(target.dataset.go, { moveFocus: true });
  if (event.target.closest('[data-reload]')) location.reload();
});

start();
