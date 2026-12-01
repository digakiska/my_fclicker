// ===== Telegram Mini App init =====
const tg = window.Telegram ? window.Telegram.WebApp : null;
if (tg) {
  tg.ready();
  tg.expand();           // развернуть на весь экран
  try { tg.setHeaderColor('#0f1216'); } catch (e) {}
  try { tg.setBackgroundColor('#0f1216'); } catch (e) {}
}

// Имя игрока из Telegram (если открыто в ТГ)
const playerName =
  (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name)
    ? tg.initDataUnsafe.user.first_name
    : 'Игрок';

// ===== Состояние игры =====
const DEFAULT_STATE = {
  balance: 0,
  perTap: 1,
  tapLevel: 1,
  energy: 1000,
  energyMax: 1000,
  energyLevel: 1,
  autoLevel: 0,
  totalEarned: 0,
};

let state = loadState();

// Уровни игрока по суммарно заработанным монетам
const LEVELS = [
  { name: 'Новичок',   need: 0 },
  { name: 'Любитель',  need: 1000 },
  { name: 'Профи',     need: 5000 },
  { name: 'Мастер',    need: 20000 },
  { name: 'Магнат',    need: 100000 },
  { name: 'Легенда',   need: 500000 },
];

// ===== DOM =====
const $ = (id) => document.getElementById(id);
const coin = $('coin');

// ===== Сохранение =====
function loadState() {
  try {
    const raw = localStorage.getItem('clicker_state');
    if (raw) return { ...DEFAULT_STATE, ...JSON.parse(raw) };
  } catch (e) {}
  return { ...DEFAULT_STATE };
}
function saveState() {
  try { localStorage.setItem('clicker_state', JSON.stringify(state)); } catch (e) {}
}

// ===== Стоимость улучшений (растёт с уровнем) =====
function tapCost()    { return Math.floor(50 * Math.pow(1.5, state.tapLevel - 1)); }
function energyCost() { return Math.floor(100 * Math.pow(1.6, state.energyLevel - 1)); }
function autoCost()   { return Math.floor(200 * Math.pow(1.8, state.autoLevel)); }

// ===== Отрисовка =====
function fmt(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return Math.floor(n).toString();
}

function currentLevel() {
  let lvl = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (state.totalEarned >= LEVELS[i].need) lvl = i;
  }
  return lvl;
}

function render() {
  $('balance').textContent = fmt(state.balance);
  $('perTap').textContent = state.perTap;
  $('energy').textContent = Math.floor(state.energy);
  $('energyMax').textContent = state.energyMax;

  // уровень
  const lvl = currentLevel();
  $('levelName').textContent = LEVELS[lvl].name;
  $('levelNum').textContent = 'Ур. ' + (lvl + 1);
  const curNeed = LEVELS[lvl].need;
  const nextNeed = lvl + 1 < LEVELS.length ? LEVELS[lvl + 1].need : curNeed;
  const pct = nextNeed > curNeed
    ? Math.min(100, ((state.totalEarned - curNeed) / (nextNeed - curNeed)) * 100)
    : 100;
  $('progressFill').style.width = pct + '%';

  // магазин
  $('tapLevel').textContent = state.tapLevel;
  $('energyLevel').textContent = state.energyLevel;
  $('autoLevel').textContent = state.autoLevel;
  $('tapCost').textContent = fmt(tapCost());
  $('energyCost').textContent = fmt(energyCost());
  $('autoCost').textContent = fmt(autoCost());

  // доступность кнопок
  document.querySelector('#buyTap .buy-btn').disabled = state.balance < tapCost();
  document.querySelector('#buyEnergy .buy-btn').disabled = state.balance < energyCost();
  document.querySelector('#buyAuto .buy-btn').disabled = state.balance < autoCost();
}

// ===== Тап по монете =====
function haptic(style) {
  if (tg && tg.HapticFeedback) {
    try { tg.HapticFeedback.impactOccurred(style); } catch (e) {}
  }
}

function onTap(e) {
  if (state.energy < state.perTap) {
    haptic('rigid');
    return;
  }
  state.balance += state.perTap;
  state.totalEarned += state.perTap;
  state.energy -= state.perTap;

  // анимация монеты
  coin.classList.remove('pop');
  void coin.offsetWidth;
  coin.classList.add('pop');

  // всплывающее +N
  const x = (e.touches ? e.touches[0].clientX : e.clientX) || window.innerWidth / 2;
  const y = (e.touches ? e.touches[0].clientY : e.clientY) || window.innerHeight / 2;
  showFloat('+' + state.perTap, x, y);

  haptic('light');
  render();
  saveState();
}

function showFloat(text, x, y) {
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.left = (x - 15) + 'px';
  el.style.top = (y - 30) + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 800);
}

coin.addEventListener('click', onTap);

// ===== Покупки =====
function buy(kind) {
  if (kind === 'tap' && state.balance >= tapCost()) {
    state.balance -= tapCost();
    state.tapLevel++;
    state.perTap++;
  } else if (kind === 'energy' && state.balance >= energyCost()) {
    state.balance -= energyCost();
    state.energyLevel++;
    state.energyMax += 500;
  } else if (kind === 'auto' && state.balance >= autoCost()) {
    state.balance -= autoCost();
    state.autoLevel++;
  } else {
    haptic('rigid');
    return;
  }
  haptic('medium');
  render();
  saveState();
}

$('buyTap').querySelector('.buy-btn').addEventListener('click', () => buy('tap'));
$('buyEnergy').querySelector('.buy-btn').addEventListener('click', () => buy('energy'));
$('buyAuto').querySelector('.buy-btn').addEventListener('click', () => buy('auto'));

// ===== Сброс =====
$('resetBtn').addEventListener('click', () => {
  const ok = confirm('Точно сбросить весь прогресс?');
  if (ok) {
    state = { ...DEFAULT_STATE };
    saveState();
    render();
  }
});

// ===== Фоновые циклы =====
// восстановление энергии: +3/сек
setInterval(() => {
  if (state.energy < state.energyMax) {
    state.energy = Math.min(state.energyMax, state.energy + 3);
    render();
    saveState();
  }
}, 1000);

// автокликер: +autoLevel монет/сек
setInterval(() => {
  if (state.autoLevel > 0) {
    state.balance += state.autoLevel;
    state.totalEarned += state.autoLevel;
    render();
    saveState();
  }
}, 1000);

// ===== Старт =====
render();
