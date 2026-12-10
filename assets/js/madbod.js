/* madbod studio — рух сторінки. Без JS і з reduced motion весь вміст видно (див. site.css). */
(() => {
  'use strict';
  const root = document.documentElement;
  const RM = root.classList.contains('rm');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wide = () => matchMedia('(min-width: 768px)').matches;
  const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Медіа робіт: цикл 3–5 с без звуку + постер (монтаж — brand-gen-studio/jobs/showreel). */
  const MEDIA = Object.fromEntries(['aurum', 'audi', 'zalyshsya', 'honey', 'vollebak', 'wondercoat', 'latexfauna', 'lihtar']
    .map(k => [k, { loop: `assets/media/loop-${k}.mp4`, poster: `assets/media/poster-${k}.webp` }]));

  /* Секунди зупинок AURUM — з aurum-holds.json (зміряно з кадрів кліпу). side: з якого боку від кадру лок-ап; y: висота деталі 0..1. */
  const AURUM = {
    fps: 25, duration: 30.16, brandAt: 25.8,       // кліп aurum-scrub.mp4: 754 кадри, кожен ключовий
    holds: [                                        // brand-gen-studio/jobs/aurum-watch-concept/aurum-holds.json
      { t0: 7.2, t1: 9.6, n: '28 800', l: 'півколивань за годину', side: 'r', x: .42, y: .20 },    // спіраль балансу під мостом із рубіном
      { t0: 12.4, t1: 14.4, n: '100%', l: 'механіка, без батарейки', side: 'l', x: .30, y: .35 }, // латунна зубчаста передача
      { t0: 15.2, t1: 17.4, n: '72 год', l: 'запас ходу', side: 'r', x: .50, y: .50 },            // барабан із пружиною
      { t0: 18.8, t1: 20.6, n: '9', l: 'твердість сапфіру за Моосом', side: 'l', x: .50, y: .38 }, // сапфірове скло
    ],
  };

  /* ---------- проява прозорістю, 400 мс ---------- */
  const revealIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.dataset.in = ''; revealIO.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]').forEach((el, i) => { el.style.transitionDelay = `${(i % 6) * 80}ms`; revealIO.observe(el); });

  /* ---------- назва збирається з «розкладки» ---------- */
  const title = $('[data-assemble]');
  if (title && !RM && window.gsap) {
    const text = title.textContent;
    title.setAttribute('aria-label', text);
    title.textContent = '';
    const chars = [...text].map((c, i) => {
      const s = document.createElement('span');
      s.className = 'ch'; s.setAttribute('aria-hidden', 'true');
      s.textContent = c === ' ' ? ' ' : c;
      title.appendChild(s);
      return s;
    });
    // кожна літера стоїть на своїй «осі» — як деталь у розкладці
    const offs = chars.map((_, i) => ((i * 37) % 7 - 3) * 14 + (i % 2 ? 18 : -18));
    gsap.fromTo(chars, { y: i => offs[i], opacity: 0 },
      { y: 0, opacity: 1, duration: .7, ease: 'expo.out', stagger: .018, delay: .15, clearProps: 'transform' });
  }

  /* ---------- відео: вантаж лише коли треба, пауза поза екраном ---------- */
  const playIO = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) { if (!v.src && v.dataset.src) v.src = v.dataset.src; v.play().catch(() => {}); }
    else v.pause();
  }), { rootMargin: '200px 0px' });

  const hv = $('.hero__video');
  if (hv && !RM) {
    const start = () => {
      hv.src = wide() ? hv.dataset.srcWide : hv.dataset.srcTall;
      hv.addEventListener('playing', () => hv.classList.add('is-on'), { once: true });
      hv.play().catch(() => {});
      playIO.observe(hv);
    };
    if (document.readyState === 'complete') setTimeout(start, 300); else addEventListener('load', () => setTimeout(start, 300), { once: true });
  }

  /* ---------- шоурил гасне в порожнечу ---------- */
  const heroMedia = $('.hero__media');
  const heroBody = $('.hero__body');

  /* ---------- «Розкладка»: прокрутка тримає час кліпу ---------- */
  // smoothDamp-погоня й серіалізовані seek — механіка Magic Hour (Kedhareswer Naidu, 21st.dev, MIT), переписано на чистий JS.
  const rz = $('.rz'), rv = $('.rz__video'), locksBox = $('.rz__locks'), brand = $('.rz__brand');
  const bar = $('.rz__bar i'), clock = $('.rz__clock'), stage = $('.rz__stage'), pin = $('.rz__pin'), side = $('.rz__side');
  let rzProgress = 0;
  let dockTarget = null;   // ставить індекс робіт: куди «лягає» годинник після розкладки
  if (rz && rv && !RM) {
    const locks = AURUM.holds.map(h => {
      const el = document.createElement('div');
      el.className = `lock lock--${h.side}`;
      el.style.top = `${h.y * 100}%`;
      el.innerHTML = `<b>${h.n}</b><span>${h.l}</span>`;
      locksBox.appendChild(el);
      return el;
    });
    // мітки зупинок на шкалі часу: сторінка читається як креслення-розкладка, а не як плеєр
    const barBox = $('.rz__bar');
    const ticks = AURUM.holds.map(h => { const m = document.createElement('s'); m.style.left = `${h.t0 / AURUM.duration * 100}%`; barBox.appendChild(m); return m; });
    // виноска тягнеться від числа до самої деталі (x — центр деталі в кадрі)
    const leads = () => {
      const W = stage.offsetWidth, desk = matchMedia('(min-width: 1080px)').matches;
      AURUM.holds.forEach((h, i) => {
        const lead = desk ? (h.side === 'r' ? (1 - h.x) * W + 14 : h.x * W + 14) : h.x * W + (h.side === 'r' ? 8 : 14);
        locks[i].style.setProperty('--lead', `${Math.round(lead)}px`);
      });
    };
    leads(); addEventListener('resize', leads);
    let fade = 1, lastT = 0;
    const fps = AURUM.fps, total = AURUM.duration;
    let frames = Math.round(total * fps), pos = 0, vel = 0, target = 0, last = 0, raf = 0, pending = null, ready = false;

    const smoothDamp = (cur, tgt, v, st, maxSp, dt) => {
      const o = 2 / st, x = o * dt, d = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
      const maxCh = maxSp * st, ch = clamp(cur - tgt, -maxCh, maxCh), lt = cur - ch, tmp = (v + o * ch) * dt;
      let nv = (v - o * tmp) * d, np = lt + (ch + tmp) * d;
      if ((tgt - cur > 0) === (np > tgt)) { np = tgt; nv = 0; }
      return [np, nv];
    };
    const seek = t => { if (rv.seeking) { pending = t; return; } pending = null; rv.currentTime = t; };
    rv.addEventListener('seeked', () => { if (pending !== null) { const t = pending; pending = null; rv.currentTime = t; } });

    const paint = t => {
      lastT = t;
      ticks.forEach((m, i) => { if (t >= AURUM.holds[i].t0) m.dataset.on = ''; else delete m.dataset.on; });
      bar.style.transform = `scaleX(${clamp(t / total, 0, 1)})`;
      const s = Math.floor(t);
      clock.textContent = `00:${String(s).padStart(2, '0')} / 00:${String(Math.round(total)).padStart(2, '0')}`;
      // доки кліп не готовий, на екрані постер (кадр 0) — написи деталей і назву не показуємо
      AURUM.holds.forEach((h, i) => locks[i].classList.toggle('is-on', ready && t >= h.t0 && t < h.t1));
      const b = ready ? clamp((t - AURUM.brandAt) / .7, 0, 1) : 0;
      brand.style.opacity = b * fade; brand.style.filter = `blur(${(1 - b) * 12}px)`;
    };
    let lastFrame = -1;
    const loop = now => {
      raf = 0;
      // крок — реальний час між кадрами (до 0,25 с): на повільному пристрої погоня не сповільнюється разом із частотою кадрів
      const dt = last ? Math.min((now - last) / 1000, .25) : 1 / 60; last = now;
      [pos, vel] = smoothDamp(pos, target, vel, .11, fps * 4, dt);
      const f = Math.round(clamp(pos, 0, frames - 1));
      if (f !== lastFrame) { lastFrame = f; const t = f / fps; if (ready) seek(Math.min(t, rv.duration - .001)); paint(t); }
      if (Math.abs(target - pos) > .002 || Math.abs(vel) > .002) raf = requestAnimationFrame(loop); else last = 0;
    };
    const setProgress = p => { target = clamp(p, 0, 1) * (frames - 1); if (!raf) raf = requestAnimationFrame(loop); };

    // вантажимо скраб (11 МБ) лише після першої прокрутки вниз — не при відкритті сторінки
    const armScrub = () => {
      if (scrollY < 40) return;
      removeEventListener('scroll', armScrub);
      const attach = src => {
        rv.addEventListener('loadeddata', () => {
          frames = Math.max(1, Math.round(rv.duration * fps)); ready = true;
          rv.classList.add('is-on'); lastFrame = -1; setProgress(rzProgress);
        }, { once: true });
        rv.src = src; rv.load();
      };
      // Кліп беремо цілком у пам'ять: blob перемотується в будь-якому браузері й на будь-якому сервері
      // (без підтримки Range seek стоїть на кадрі 0), і скраб не чекає мережі посеред прокрутки.
      fetch(rv.dataset.src).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then(b => attach(URL.createObjectURL(b)))
        .catch(() => attach(rv.dataset.src));
    };
    addEventListener('scroll', armScrub, { passive: true });
    armScrub();

    rz._setProgress = setProgress;
    paint(0);

    /* ---------- передача AURUM → «Роботи»: зібраний годинник летить у свій рядок індексу ---------- */
    // FLIP прокруткою, лише transform: з місця, де кадр стояв у мить відпуску закріплення, — у прев'ю рядка AURUM;
    // наприкінці кадр розчиняється в прев'ю цього рядка, і далі ним керує курсор.
    const setFade = f => { if (f !== fade) { fade = f; paint(lastT); } };
    rz._fly = vh => {
      const r = rz.getBoundingClientRect(), s = vh - r.bottom;   // скільки прокручено після відпуску
      const T = dockTarget && dockTarget();
      if (s <= 0 || !T) {
        if (stage.style.transform) { stage.style.transform = ''; stage.style.opacity = ''; side.style.opacity = ''; locksBox.style.opacity = ''; }
        if (T) T.set(0, 0);
        setFade(1); return;
      }
      // швидка прокрутка: скраб міг відстати — у політ годинник іде вже зібраним, без написів деталей
      if (Math.abs(target - pos) > 1) { pos = target; vel = 0; if (!raf) raf = requestAnimationFrame(loop); }
      const pr = pin.getBoundingClientRect();
      const nat = { x: pr.left + stage.offsetLeft, y: pr.top + stage.offsetTop, w: stage.offsetWidth };
      const src = { x: nat.x, y: nat.y + s, w: nat.w };           // де кадр стояв у мить відпуску
      const tr = T.rect;
      const d0 = tr.top + tr.height / 2 + s - vh * .5;             // посадка — коли рядок посередині екрана
      const u = d0 > 0 ? clamp(s / d0, 0, 1) : 1;
      const e = u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;    // power2.inOut
      const vx = src.x + (tr.left - src.x) * e, vy = src.y + (tr.top - src.y) * e, k = (src.w + (tr.width - src.w) * e) / nat.w;
      stage.style.transform = `translate3d(${(vx - nat.x).toFixed(1)}px, ${(vy - nat.y).toFixed(1)}px, 0) scale(${k.toFixed(4)})`;
      const swap = clamp((u - .78) / .22, 0, 1);
      stage.style.opacity = String(1 - swap);
      T.set(swap, u);
      side.style.opacity = String(1 - clamp(u / .25, 0, 1));   // підпис розкладки гасне, поки годинник летить
      locksBox.style.opacity = '0';
      setFade(1 - clamp(u / .3, 0, 1));
    };
  }

  /* ---------- індекс робіт: підсвітка рядка + прев'ю за курсором ---------- */
  // механіка Interactive List Preview (Hyperiux Vault, 21st.dev, MIT): clip-path inset(50%)→0, рухома підсвітка, лерп курсора.
  const list = $('.ix__list'), float = $('.ix__float');
  const rows = $$('.ix__row');
  const mkVideo = (k, eager) => {
    const m = MEDIA[k];
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'none';
    v.poster = m.poster; v.dataset.src = m.loop; v.setAttribute('aria-hidden', 'true');
    if (eager) v.src = m.loop;
    return v;
  };

  if (list && finePointer() && wide() && window.gsap) {
    const hl = document.createElement('div'); hl.className = 'ix__hl'; list.prepend(hl);
    gsap.set(hl, { opacity: 0, y: 0, height: 0 });
    const prevs = rows.map(r => {
      const p = document.createElement('div'); p.className = 'ix__prev';
      p.appendChild(mkVideo(r.dataset.media)); float.appendChild(p);
      gsap.set(p, { clipPath: 'inset(50%)', visibility: 'hidden' });
      return p;
    });
    let z = 10, active = -1, docked = false, dockFree = false;
    // прев'ю стоїть на висоті рядка, але не вище за верх списку (інакше перший рядок накриває підпис над списком)
    const place = i => {
      const rb = rows[i].getBoundingClientRect(), fb = float.getBoundingClientRect(), lb = list.getBoundingClientRect();
      const y = Math.max(rb.top - fb.top + rb.height / 2 - prevs[i].offsetHeight / 2, lb.top - fb.top);
      prevs[i].style.top = `${y}px`;
      prevs[i].style.transform = 'none';
    };
    // годинник з «Розкладки» сідає в прев'ю рядка AURUM
    dockTarget = () => { place(0); return { rect: prevs[0].getBoundingClientRect(), set: (o, u) => {
      if (u < .5) dockFree = false;
      if (dockFree) return;
      const p = prevs[0], v = p.firstChild;
      if (o > 0) {
        if (!docked) {
          docked = true; active = 0; gsap.killTweensOf(p);
          gsap.set(p, { zIndex: ++z, visibility: 'visible', clipPath: 'inset(0%)' });
          if (!v.src) v.src = v.dataset.src; v.play().catch(() => {});
        }
        p.style.opacity = String(o);
      } else if (docked) {
        docked = false; if (active === 0) active = -1;
        p.style.opacity = ''; gsap.set(p, { visibility: 'hidden', clipPath: 'inset(50%)' }); v.pause();
      }
    } }; };
    const cur = { x: 0, y: 0 }, tgt = { x: 0, y: 0 };
    const tick = () => {
      cur.x += (tgt.x - cur.x) * .18; cur.y += (tgt.y - cur.y) * .18;
      float.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const out = i => {
      const p = prevs[i]; gsap.killTweensOf(p);
      gsap.to(p, { clipPath: 'inset(50%)', duration: .6, ease: 'power3.inOut', onComplete: () => { gsap.set(p, { visibility: 'hidden' }); p.firstChild.pause(); } });
    };
    rows.forEach((r, i) => {
      r.addEventListener('mouseenter', () => {
        const p = prevs[i], v = p.firstChild;
        const keep = i === 0 && docked && active === 0;   // прев'ю AURUM уже відкрите посадкою
        dockFree = true;
        if (active > -1 && active !== i) { rows[active].classList.remove('is-hot'); out(active); }
        active = i; r.classList.add('is-hot');
        p.style.opacity = '';
        const lb = list.getBoundingClientRect(), rb = r.getBoundingClientRect();
        gsap.to(hl, { y: rb.top - lb.top, height: rb.height, opacity: 1, duration: .35, ease: 'power3.out', overwrite: 'auto' });
        place(i);
        if (!v.src) v.src = v.dataset.src;
        v.play().catch(() => {});
        if (keep) return;
        gsap.killTweensOf(p);
        gsap.set(p, { zIndex: ++z, visibility: 'visible', clipPath: 'inset(50%)' });
        gsap.to(p, { clipPath: 'inset(0%)', duration: .6, ease: 'power2.inOut' });
      });
      r.addEventListener('focusin', () => r.dispatchEvent(new Event('mouseenter')));
    });
    list.addEventListener('mouseleave', () => {
      if (active > -1) { rows[active].classList.remove('is-hot'); out(active); active = -1; }
      gsap.to(hl, { opacity: 0, duration: .35, ease: 'power2.out', overwrite: 'auto' });
      tgt.x = 0; tgt.y = 0;
    });
    list.addEventListener('mousemove', e => {
      const b = list.getBoundingClientRect();
      tgt.x = ((e.clientX - b.left) / b.width - .5) * 20;
      tgt.y = ((e.clientY - b.top) / b.height - .5) * 20;
    });
  } else if (list) {
    // дотик / вузький екран: відео в потоці, грає, лише коли видно
    rows.forEach(r => {
      const fig = document.createElement('div'); fig.className = 'ix__inline';
      const img = document.createElement('img');
      img.src = MEDIA[r.dataset.media].poster; img.alt = ''; img.loading = 'lazy'; img.width = 720; img.height = 1280;
      fig.appendChild(img);
      if (!RM) { const v = mkVideo(r.dataset.media); fig.appendChild(v); playIO.observe(v); }
      r.appendChild(fig);
    });
    const fig0 = rows[0].querySelector('.ix__inline');
    if (!RM) dockTarget = () => ({ rect: fig0.getBoundingClientRect(), set: o => { fig0.style.opacity = String(o); } });
  }

  /* ---------- склейка «Кадри» → контакт ---------- */
  // лінія монтажу проходить екраном зліва направо: ліворуч від неї стрічка кадрів зрізана, заголовок контакту вже відкритий
  const ctBig = $('[data-wipe]'), strip = $('.kd__strip'), cutSide = $('[data-cut-side]');
  let wipe = null;
  if (ctBig && strip && !RM) {
    const cut = document.createElement('div'); cut.className = 'splice'; cut.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cut);
    wipe = vh => {
      const hb = ctBig.getBoundingClientRect();
      const sb0 = strip.getBoundingClientRect(), gone = vh * .92 - hb.top, left = sb0.bottom - 80;
      let k = gone <= 0 ? 0 : left <= 0 ? 1 : clamp(gone / (gone + left), 0, 1);
      if (scrollY + vh >= document.documentElement.scrollHeight - 2) k = 1;   // кінець сторінки — заголовок завжди видно
      const X = k * innerWidth;
      strip.style.clipPath = k <= 0 ? '' : `inset(0 0 0 ${X.toFixed(1)}px)`;
      const under = $('.kd__under'); if (under) under.style.clipPath = k <= 0 ? '' : `inset(0 ${Math.max(0, innerWidth - X).toFixed(1)}px 0 0)`;
      ctBig.style.clipPath = k >= 1 ? '' : `inset(-24px ${Math.max(0, hb.right - X).toFixed(1)}px -24px 0)`;
      if (cutSide) { const sr = cutSide.getBoundingClientRect(); cutSide.style.clipPath = k >= 1 ? '' : `inset(-8px ${Math.max(0, sr.right - X).toFixed(1)}px -8px 0)`; }
      const on = k > 0 && k < 1;
      cut.style.opacity = on ? '1' : '0';
      if (on) {
        const sb = strip.getBoundingClientRect(), top = clamp(sb.top, 0, vh), bot = clamp(hb.bottom, 0, vh);
        cut.style.transform = `translate3d(${(X - 1).toFixed(1)}px, ${top.toFixed(1)}px, 0) scaleY(${Math.max(1, bot - top).toFixed(1)})`;
      }
    };
  }

  /* ---------- речення-процес фарбується прокруткою ---------- */
  const paintLine = $('[data-paint]');
  let words = [];
  if (paintLine) {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'B') walk(n);
        else if (n.nodeType === 1) { n.classList.add('w'); n.dataset.lit = ''; }
      });
    };
    walk(paintLine);
    words = $$('.w', paintLine);
    if (RM) words.forEach(w => { w.dataset.lit = ''; });
  }

  /* ---------- один обробник прокрутки ---------- */
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const vh = innerHeight, y = scrollY;
    if (heroMedia && !RM) {
      const k = clamp(y / (vh * .9), 0, 1);
      heroMedia.style.opacity = 1 - k;
      heroBody.style.opacity = 1 - clamp(y / (vh * .5), 0, 1);
    }
    if (rz && rz._setProgress) {
      const r = rz.getBoundingClientRect();
      rzProgress = clamp(-r.top / (r.height - vh), 0, 1);
      rz._setProgress(rzProgress);
    }
    if (rz && rz._fly) rz._fly(vh);
    if (wipe) wipe(vh);
    if (words.length && !RM) {
      const r = paintLine.getBoundingClientRect();
      // фарбування починається, коли верх речення на 90 % екрана, і закінчується, коли низ речення на 60 %
      const p = clamp((vh * .9 - r.top) / (vh * .3 + r.height), 0, 1);
      const n = Math.round(p * words.length);
      words.forEach((w, i) => { if (!w.tagName || w.tagName === 'B') return; if (i < n) w.dataset.lit = ''; else delete w.dataset.lit; });
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
})();
