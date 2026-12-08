/* Цех85 × Сумерки · «Спаси свой десерт!»
   Движок игры: экраны, переходы, выбор десерта, прогресс, параллакс.
   Без зависимостей. Весь сюжет (маршруты и тексты десертов) — в блоке STORY ниже. */
(() => {
  'use strict';

  /* ═══════════════ STORY ═══════════════
     Здесь меняется всё, что относится к логике игры. */

  // Ссылка для кнопок «Посмотреть меню Цех85». Пока пусто — кнопка ничего не открывает.
  const MENU_URL = '';

  // Десерты. `gen` — как название встроено в реплику Джейкоба.
  const DISHES = {
    edward: { name: 'Торт «Эдвард»',      gen: 'торт “Эдвард”',       img: 'assets/img/dessert-edward-tile.jpg' },
    jacob:  { name: 'Торт «Джейкоб»',     gen: 'торт “Джейкоб”',      img: 'assets/img/dessert-jacob.webp' },
    pane:   { name: 'Пане Банан-Пралини', gen: 'пане Банан-Пралини',  img: 'assets/img/dessert-pane.jpg' }
  };

  const state = { dish: 'edward', coffee: false, path: null };

  // Кнопка data-action="…" → id следующего экрана.
  const ACTIONS = {
    'start':           () => 'cafe',

    'cafe:coffee':     () => 'coffee',
    'cafe:desserts':   () => 'desserts',

    'coffee:take':     () => { state.coffee = true; selectCoffee(true); return 'desserts'; },
    'desserts:choose': () => 'jacob-eats',

    'eats:hide':       () => 'forest',        // спрятать десерт
    'eats:talk':       () => 'jacob-talk',    // отвлечь Джейкоба разговором
    'talk:go':         () => 'forest',        // любая из трёх реплик

    'forest:short':    () => { state.path = 'short'; return 'james'; },
    'forest:long':     () => { state.path = 'long';  return 'james'; },

    'james:coffee':    () => 'end-james',     // кофе оказалось недостаточно
    'james:deal':      () => 'end-saved',     // договорились — торт спасён
    'james:hide':      () => 'end-jacob',     // спрятал в лесу — нашёл Джейкоб

    'restart':         () => { state.dish = 'edward'; state.coffee = false; state.path = null; applyDish(); resetCards(); return 'start'; }
  };

  /* ═══════════════ Движок ═══════════════ */
  const root   = document.documentElement;
  const stage  = document.querySelector('.stage');
  const screens = new Map([...document.querySelectorAll('.screen')].map(s => [s.dataset.screen, s]));
  const chapterEl = document.getElementById('chapter');
  const markersEl = document.getElementById('markers');
  const noteEl    = document.getElementById('note');
  const markers   = [...markersEl.children];
  const TOTAL = markers.length;
  const DEFAULT_NOTE = noteEl.textContent;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer  = window.matchMedia('(hover: hover) and (pointer: fine)');
  const mobileLayout = window.matchMedia('(max-width:860px), (max-aspect-ratio:1/1)');

  let current = null;
  let busy = false;

  /* — десерт: подпись в полароидах, реплика Джейкоба, картинка — */
  function applyDish() {
    const d = DISHES[state.dish];
    document.querySelectorAll('[data-bind="dish-name"]').forEach(el => { el.textContent = d.name; });
    document.querySelectorAll('[data-bind="dish-gen"]').forEach(el => { el.textContent = d.gen; });
    document.querySelectorAll('.pol').forEach(p => {
      p.dataset.dish = state.dish;
      const img = p.querySelector('.pol__img img');
      if (img && !img.src.endsWith(d.img)) img.src = d.img;
    });
  }

  function selectDish(id) {
    state.dish = id;
    document.querySelectorAll('#s-desserts .card').forEach(c => {
      const on = c.dataset.card === id;
      c.classList.toggle('is-selected', on);
      c.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    applyDish();
  }
  function selectCoffee(on) {
    const c = document.querySelector('#s-coffee .card');
    c.classList.toggle('is-selected', on);
    c.setAttribute('aria-checked', on ? 'true' : 'false');
  }
  function resetCards() { selectDish('edward'); selectCoffee(false); }

  /* — прогресс — */
  function updateProgress(screen) {
    const n = Number(screen.dataset.chapter) || 1;
    markers.forEach((m, i) => m.classList.toggle('is-on', i < n));
    chapterEl.textContent = 'ГЛАВА 0' + n + ' / 0' + TOTAL + ' · ' + screen.dataset.label;
    chapterEl.dataset.spaced = screen.classList.contains('screen--shop') ? 'true' : 'false';
    markersEl.setAttribute('aria-valuenow', String(n));
    markersEl.setAttribute('aria-label', 'Глава ' + n + ' из ' + TOTAL);
    noteEl.textContent = screen.dataset.note || DEFAULT_NOTE;
  }

  /* — показ экрана — */
  function enter(id, { instant = false } = {}) {
    const next = screens.get(id);
    if (!next) return;
    const prev = current;

    if (prev) { prev.classList.remove('is-active', 'is-in'); }
    next.classList.add('is-active');
    current = next;
    updateProgress(next);
    applyDish();
    resetParallax();

    if (mobileLayout.matches) window.scrollTo(0, 0);

    const go = () => requestAnimationFrame(() => requestAnimationFrame(() => next.classList.add('is-in')));
    if (instant) { go(); } else { go(); }

    const h1 = next.querySelector('h1');
    if (h1 && prev) {
      h1.setAttribute('tabindex', '-1');
      h1.focus({ preventScroll: true });
    }
  }

  function goTo(id) {
    if (busy) return;
    if (!current) { enter(id); return; }
    busy = true;
    stage.dataset.state = 'leaving';
    const wait = reduceMotion.matches ? 0 : 650;
    setTimeout(() => {
      enter(id);
      stage.dataset.state = 'idle';
      busy = false;
    }, wait);
  }

  /* — клики по кнопкам — */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn) {
      const fn = ACTIONS[btn.dataset.action];
      if (!fn || busy) return;
      const next = fn();
      if (next) {
        stage.dispatchEvent(new CustomEvent('story:go', { bubbles: true, detail: { action: btn.dataset.action, to: next } }));
        goTo(next);
      }
      return;
    }

    const card = e.target.closest('#s-desserts .card');
    if (card) { selectDish(card.dataset.card); return; }
    const cup = e.target.closest('#s-coffee .card');
    if (cup) { selectCoffee(true); return; }

    if (e.target.closest('a[data-menu]')) {
      if (!MENU_URL) e.preventDefault();
    }
  });

  // стрелки в группе десертов
  document.getElementById('s-desserts').addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
    const cards = [...document.querySelectorAll('#s-desserts .card')];
    const i = cards.findIndex(c => c.classList.contains('is-selected'));
    const d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
    const n = cards[(i + d + cards.length) % cards.length];
    selectDish(n.dataset.card);
    n.focus();
    e.preventDefault();
  });

  if (MENU_URL) document.querySelectorAll('a[data-menu]').forEach(a => { a.href = MENU_URL; });

  /* ═══════════════ Параллакс ═══════════════
     Фон и баблы двигаются в разные стороны. Только для мыши. */
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;

  const tick = () => {
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    if (current) {
      current.style.setProperty('--mx', cx.toFixed(3));
      current.style.setProperty('--my', cy.toFixed(3));
    }
    raf = (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001)
      ? requestAnimationFrame(tick)
      : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function resetParallax() { tx = ty = cx = cy = 0; if (current) { current.style.setProperty('--mx', 0); current.style.setProperty('--my', 0); } }

  const onMove = (e) => {
    const r = stage.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width  - 0.5) * 2;
    ty = ((e.clientY - r.top)  / r.height - 0.5) * 2;
    kick();
  };
  const onLeave = () => { tx = 0; ty = 0; kick(); };

  const bindParallax = () => {
    stage.removeEventListener('pointermove', onMove);
    stage.removeEventListener('pointerleave', onLeave);
    if (finePointer.matches && !reduceMotion.matches && !mobileLayout.matches) {
      stage.addEventListener('pointermove', onMove, { passive: true });
      stage.addEventListener('pointerleave', onLeave);
    } else {
      tx = ty = 0; kick();
    }
  };
  bindParallax();
  [reduceMotion, finePointer, mobileLayout].forEach(m => m.addEventListener?.('change', bindParallax));

  /* ═══════════════ Старт ═══════════════
     Ждём шрифты (но не дольше 1.2 с), чтобы текст не «прыгал». Можно открыть экран
     по ссылке: index.html#james — удобно для проверки вёрстки. */
  markers.forEach((m, i) => m.style.setProperty('--i', i));

  const hash = location.hash.replace('#', '');
  const first = screens.has(hash) ? hash : 'start';

  const fontsReady = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))])
    : Promise.resolve();
  fontsReady.then(() => enter(first, { instant: true }));

  // возврат из bfcache не должен оставлять экран «в переходе»
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) { stage.dataset.state = 'idle'; busy = false; }
  });
})();
