/* «Сайти»: сторінка Velira гортається у вікні разом із прокруткою (лише transform, з погонею — як скраб AURUM),
   а наведення на рядок відкриває в тому самому вікні перший екран цього сайту — тією ж механікою clip-path,
   що й прев'ю в «Роботах» (inset(50%) → 0). Без руху: кадр стоїть, прев'ю міняються без анімації. */
(() => {
  const RM = document.documentElement.classList.contains('rm');
  const win = document.querySelector('.st__win');
  if (!win) return;
  const view = win.querySelector('.st__view'), shot = win.querySelector('.st__shot'), peek = win.querySelector('.st__peek');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- сторінка гортається у вікні ---------- */
  let target = 0, cur = 0, raf = 0, last = 0;
  const measure = () => {
    const r = win.getBoundingClientRect(), vh = innerHeight;
    const travel = Math.max(0, shot.offsetHeight - view.offsetHeight);
    // старт — коли низ вікна заходить на екран, кінець — коли верх вікна виходить за верх екрана
    const p = clamp((vh - r.top) / (vh + r.height), 0, 1);
    target = p * travel;
  };
  const tick = now => {
    const dt = last ? Math.min((now - last) / 1000, .1) : 1 / 60; last = now;
    cur += (target - cur) * (1 - Math.exp(-dt * 9));          // погоня ≈ 110 мс: прокрутка не смикає кадр
    if (Math.abs(target - cur) < .3) cur = target;
    shot.style.transform = `translate3d(0, ${(-cur).toFixed(1)}px, 0)`;
    raf = cur === target ? 0 : requestAnimationFrame(tick);
    if (!raf) last = 0;
  };
  const kick = () => { measure(); if (!raf) raf = requestAnimationFrame(tick); };
  if (!RM) {
    const onScroll = () => { const r = win.getBoundingClientRect(); if (r.bottom > -200 && r.top < innerHeight + 200) kick(); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', kick);
    if (shot.complete) kick(); else shot.addEventListener('load', kick, { once: true });
  }

  /* ---------- наведення на рядок: перший екран цього сайту у вікні ---------- */
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const rows = [...document.querySelectorAll('.st__row')];
  const imgs = new Map();
  const url = win.querySelector('.st__url'), url0 = url ? url.textContent : '';
  const cap = document.querySelector('.st__cap'), cap0 = cap ? cap.textContent : '';
  let shown = null;
  const anim = (el, to, ms) => {
    if (RM || !window.gsap) { el.style.clipPath = to; return; }
    gsap.to(el, { clipPath: to, duration: ms / 1000, ease: 'power3.out', overwrite: true });
  };
  const show = row => {
    if (!fine.matches || shown === row) return;
    let img = imgs.get(row);
    if (!img) {
      img = new Image(); img.alt = ''; img.decoding = 'async'; img.src = row.dataset.shot;
      peek.appendChild(img); imgs.set(row, img);
    }
    if (shown) { const prev = imgs.get(shown); prev.style.zIndex = '0'; anim(prev, 'inset(50% 50% 50% 50%)', 260); }
    img.style.zIndex = '1';
    anim(img, 'inset(0% 0% 0% 0%)', 520);
    if (url) url.textContent = row.querySelector('b').textContent;
    if (cap && row.dataset.cap) cap.textContent = row.dataset.cap;
    shown = row;
  };
  const hide = () => {
    if (!shown) return;
    anim(imgs.get(shown), 'inset(50% 50% 50% 50%)', 320);
    if (url) url.textContent = url0;
    if (cap) cap.textContent = cap0;
    shown = null;
  };
  rows.forEach(r => {
    r.addEventListener('mouseenter', () => show(r));
    r.addEventListener('focusin', () => show(r));
  });
  const list = document.querySelector('.st__list');
  if (list) {
    list.addEventListener('mouseleave', hide);
    list.addEventListener('focusout', e => { if (!list.contains(e.relatedTarget)) hide(); });
  }
  /* шапка: прозора над шоурилом, щільна над рештою сторінки (Safari на iPhone не завжди малює backdrop-filter) */
  const nav = document.querySelector('.nav'), hero = document.querySelector('.hero');
  if (nav && hero) {
    const navTone = () => nav.classList.toggle('is-over-hero', hero.getBoundingClientRect().bottom > nav.offsetHeight + 8);
    addEventListener('scroll', navTone, { passive: true }); addEventListener('resize', navTone); navTone();
  }
  /* затримки прояви: madbod.js дає кожному [data-reveal] (i % 6) × 80 мс — у контакті й у рядках «Робіт» на телефоні
     (рядки заходять по одному) це до 0,8 с невидимого тексту. Тут — короткий власний ритм. */
  document.querySelectorAll('.ct [data-reveal]').forEach((el, i) => { el.style.transitionDelay = `${i * 60}ms`; });
  if (matchMedia('(max-width: 767px)').matches) document.querySelectorAll('.ix__row[data-reveal]').forEach(el => { el.style.transitionDelay = '0ms'; });
  /* шар під стрічкою кадрів для першої склейки: висота й місце — як у стрічки */
  const kd = document.querySelector('.kd'), kdStrip = document.querySelector('.kd__strip');
  if (kd && kdStrip && !RM) {
    const under = document.createElement('div'); under.className = 'kd__under'; under.setAttribute('aria-hidden', 'true');
    kd.insertBefore(under, kdStrip);
    const fit = () => { under.style.top = `${kdStrip.offsetTop}px`; under.style.height = `${kdStrip.offsetHeight}px`; };
    fit(); addEventListener('resize', fit); addEventListener('load', fit);
  }
  /* друга склейка «Сайти» → контакт: горизонтальна синя лінія біжить по межі розділів зліва направо,
     заголовок контакту відкривається за нею, а вікно й ціни «Сайтів» (вони саме йдуть за верх екрана) ліворуч від її голови вже вирізано —
     та сама граматика, що в першій склейці (кадри ліворуч від вертикальної лінії зрізано, «Сайти» відкрито) */
  const ct = document.querySelector('.ct'), cut = document.querySelector('.ct__cut'), big = document.querySelector('[data-cut]');
  if (ct && cut && big && !RM) {
    const exits = [...document.querySelectorAll('[data-exit]')];
    const seam = () => {
      const vh = innerHeight, top = ct.getBoundingClientRect().top;
      let k = clamp((vh * .94 - top) / (vh * .42), 0, 1);
      if (scrollY + vh >= document.documentElement.scrollHeight - 2) k = 1;
      const e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;        // power2.inOut
      cut.style.transform = `scaleX(${e.toFixed(4)})`;
      cut.style.opacity = k >= 1 ? '0' : '1';
      const bb = big.getBoundingClientRect(), X = e * innerWidth;
      big.style.clipPath = k >= 1 ? '' : `inset(-24px ${Math.max(0, bb.right - X).toFixed(1)}px -24px 0)`;
      // на телефоні й планшеті ціни з кнопкою Telegram стоять одразу перед контактом — їх не ріжемо, лише лінія й заголовок
      const cutExits = innerWidth >= 1080;
      exits.forEach(el => { el.style.clipPath = (k <= 0 || !cutExits) ? '' : `inset(-2px -2px -2px ${Math.max(-2, X - el.getBoundingClientRect().left).toFixed(1)}px)`; });
    };
    addEventListener('scroll', seam, { passive: true }); addEventListener('resize', seam); seam();
  }
})();
