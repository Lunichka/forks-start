/* Цех85 × Сумерки · «Форкс · Начало истории»
   Оживление экрана: появление, параллакс, переход к игре.
   Без зависимостей. */
(() => {
  'use strict';

  const root   = document.documentElement;
  const stage  = document.querySelector('.stage');
  const scene  = document.querySelector('.scene');
  const cta    = document.getElementById('start');
  const markers = document.querySelectorAll('.marker');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer  = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ── 1. Появление ─────────────────────────────────────────
     Ждём шрифты (но не дольше 1.2 с), чтобы текст не «прыгал». */
  markers.forEach((m, i) => m.style.setProperty('--i', i));

  const ready = () => {
    // два кадра: сначала браузер применяет начальное состояние, затем запускаем переход
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-in')));
  };
  const fontsReady = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))])
    : Promise.resolve();
  fontsReady.then(ready);

  /* ── 2. Параллакс ─────────────────────────────────────────
     Иллюстрация и бабл двигаются в разные стороны. Только для мыши. */
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;

  const tick = () => {
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    scene.style.setProperty('--mx', cx.toFixed(3));
    scene.style.setProperty('--my', cy.toFixed(3));
    raf = (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001)
      ? requestAnimationFrame(tick)
      : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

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
    if (finePointer.matches && !reduceMotion.matches) {
      stage.addEventListener('pointermove', onMove, { passive: true });
      stage.addEventListener('pointerleave', onLeave);
    } else {
      tx = ty = 0; kick();
    }
  };
  bindParallax();
  reduceMotion.addEventListener?.('change', bindParallax);
  finePointer.addEventListener?.('change', bindParallax);

  /* ── 3. «Начать историю» ──────────────────────────────────
     • шлём событие `story:start` (bubbles, cancelable) — на него можно повесить запуск игры:
         document.addEventListener('story:start', e => { e.preventDefault(); startGame(); });
     • если у кнопки задан data-next="…" — после анимации переходим по этому адресу;
     • если ни того, ни другого — анимация откатывается, страница остаётся рабочей. */
  const EXIT_MS = 1100;

  const start = () => {
    if (stage.dataset.state === 'starting') return;

    stage.dataset.state = 'starting';
    cta.setAttribute('aria-disabled', 'true');

    const next = (cta.dataset.next || '').trim();
    const notHandled = stage.dispatchEvent(new CustomEvent('story:start', {
      bubbles: true,
      cancelable: true,
      detail: { chapter: 1 }
    }));

    const wait = reduceMotion.matches ? 0 : EXIT_MS;

    if (next) {
      setTimeout(() => { window.location.assign(next); }, wait);
    } else if (notHandled) {
      // слушателей нет — возвращаем экран в исходное состояние
      setTimeout(() => {
        stage.dataset.state = 'idle';
        cta.removeAttribute('aria-disabled');
      }, wait + 500);
    }
  };

  cta.addEventListener('click', start);

  // возврат на страницу из bfcache не должен оставлять экран «в переходе»
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      stage.dataset.state = 'idle';
      cta.removeAttribute('aria-disabled');
    }
  });
})();
