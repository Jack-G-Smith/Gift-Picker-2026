(() => {
  const { settings, intro, questions, gifts, unwrap, share } = STORY;
  const stage = document.getElementById('stage');
  const back = document.getElementById('back');
  const sound = document.getElementById('sound');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOCK = 'present-gift';
  const SENT = 'present-sent';
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));

  const store = {
    get() { try { return JSON.parse(localStorage.getItem(LOCK)); } catch { return null; } },
    set(choices) { try { localStorage.setItem(LOCK, JSON.stringify(choices)); } catch { /* storage blocked */ } },
    clear() { try { localStorage.removeItem(LOCK); localStorage.removeItem(SENT); } catch { /* storage blocked */ } },
    wasSent() { try { return localStorage.getItem(SENT) === 'yes'; } catch { return false; } },
    markSent() { try { localStorage.setItem(SENT, 'yes'); } catch { /* storage blocked */ } },
  };

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  }

  /* ---------- catch typos in story.js ---------- */

  function problems() {
    const found = [], reached = new Set(), queue = [STORY.start];
    if (!questions[STORY.start]) return [`start points to "${STORY.start}", which is not a question.`];
    Object.keys(questions).filter((id) => gifts[id]).forEach((id) => found.push(`"${id}" is both a question and a gift. Rename one.`));
    while (queue.length) {
      const id = queue.pop();
      if (reached.has(id)) continue;
      reached.add(id);
      const q = questions[id];
      if (!q) continue;
      if (!Scene.names.includes(q.scene)) found.push(`Question "${id}" uses scene "${q.scene}". Pick one of: ${Scene.names.join(', ')}.`);
      if (!q.choices?.length) found.push(`Question "${id}" has no choices.`);
      (q.choices || []).forEach((c) => {
        if (questions[c.next] || gifts[c.next]) queue.push(c.next);
        else found.push(`In "${id}", the choice "${c.label}" goes to "${c.next}", which does not exist.`);
      });
    }
    [...Object.keys(questions), ...Object.keys(gifts)].filter((id) => !reached.has(id)).forEach((id) => found.push(`Nothing leads to "${id}".`));
    if (!found.length && stepsLeft(STORY.start) === Infinity) found.push('Some choices loop back on themselves, so the story can go in circles.');
    return found;
  }

  function stepsLeft(id, seen = []) {
    if (gifts[id]) return 0;
    if (seen.includes(id)) return Infinity;
    return 1 + Math.max(...questions[id].choices.map((c) => stepsLeft(c.next, [...seen, id])));
  }

  /* ---------- where she is: null = intro, otherwise the list of choices made so far ---------- */

  let path = null;
  let turn = 0;
  let opened = null;

  const direction = (index) => (index === 0 ? -1 : 1);
  function locate(p) {
    if (!p) return { id: null, stop: 0 };
    let id = STORY.start, stop = 1;
    for (const index of p) {
      const choice = questions[id]?.choices[index];
      if (!choice) return { id: STORY.start, stop: 1, stale: true };
      stop += direction(index);
      id = choice.next;
    }
    return { id, stop };
  }

  function go(next) {
    history.pushState({ path: next }, '');
    show(next);
  }

  addEventListener('popstate', (e) => {
    if (opened && settings.lockFirstGift) return;
    show(e.state?.path ?? null);
  });

  /* ---------- pages ---------- */

  function tag(label, i, onPick) {
    const button = el('button', { type: 'button', className: 'tag' }, el('span', { textContent: label }));
    button.style.setProperty('--i', i + 2);
    button.addEventListener('click', () => {
      if (stage.classList.contains('leaving')) return;
      button.classList.add('picked');
      onPick();
    });
    return button;
  }

  function words(level, title, text) {
    const heading = el(level, { textContent: title, tabIndex: -1 });
    const body = el('p', { textContent: text });
    body.style.setProperty('--i', 1);
    return el('div', { className: 'words' }, heading, body);
  }

  const introPage = () => el('div', { className: 'page intro' },
    words('h1', intro.title, intro.text),
    el('div', { className: 'choices' }, tag(intro.button, 0, () => { Sound.shake(); go([]); })));

  function questionPage(q) {
    const choices = q.choices.map((c, i) => tag(c.label, i, () => {
      Sound.phrase(path.length);
      go([...path, i]);
    }));
    return el('div', { className: 'page' }, words('h2', q.title, q.text), el('div', { className: 'choices' }, ...choices));
  }

  const BOX = `
    <svg viewBox="0 0 240 230" aria-hidden="true">
      <g class="whole">
        <path d="M30 92h180v132H30z" fill="#14594e"/>
        <path d="M30 92h180v16H30z" fill="#0c3f38"/>
        <g fill="#58b8a8">
          ${[[58, 134], [84, 172], [54, 204], [182, 134], [158, 172], [186, 204]].map(([x, y]) => `<path d="M${x} ${y - 11}l2.4 8.6 8.6 2.4-8.6 2.4L${x} ${y + 11}l-2.4-8.6-8.6-2.4 8.6-2.4z"/>`).join('')}
        </g>
        <path d="M104 92h32v132h-32z" fill="#f2b544"/>
        <g class="lid">
          <path d="M18 58h204v38H18z" fill="#1f7d74"/>
          <path d="M104 58h32v38h-32z" fill="#ffd27a"/>
          <path d="M120 58C70 62 40 44 56 22c14-19 50-4 64 36z" fill="#f2b544"/>
          <path d="M120 58c50 4 80-14 64-36-14-19-50-4-64 36z" fill="#f2b544"/>
          <path d="M116 54C88 54 66 44 72 32c7-11 30 0 44 22zM124 54c28 0 50-10 44-22-7-11-30 0-44 22z" fill="#c4812a"/>
          <rect x="106" y="42" width="28" height="22" rx="7" fill="#ffd27a"/>
        </g>
      </g>
    </svg>`;

  function giftCard(gift) {
    const experience = gift.kind === 'experience';
    return el('div', { className: `card ${experience ? 'experience' : 'thing'}` },
      experience && el('div', { className: 'stub', textContent: 'Admit one' }),
      gift.image && el('img', { src: gift.image, alt: '' }),
      el('h2', { textContent: gift.title, tabIndex: -1 }),
      el('p', { textContent: gift.text }),
      el('div', { className: 'names' }, el('span', { textContent: `To: ${settings.to}` }), el('span', { textContent: `From: ${settings.from}` })));
  }

  function answers(p, gift) {
    let id = STORY.start;
    const lines = p.map((index) => {
      const q = questions[id], choice = q.choices[index];
      id = choice.next;
      return `${q.title} ${choice.label}`;
    });
    return [share.message, '', ...lines, '', `I got: ${gift.title}`].join('\n');
  }

  function shareButton(gift) {
    const text = answers(path, gift);
    const button = tag(share.button, 0, async () => {
      button.classList.remove('picked');
      const label = button.querySelector('span');
      if (navigator.share) {
        try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      try {
        await navigator.clipboard.writeText(text);
        label.textContent = share.copied;
      } catch { prompt(share.button, text); }
    });
    return button;
  }

  async function send(gift) {
    if (!share.formId) return false;
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 12000);
    try {
      const response = await fetch(`https://formspree.io/f/${share.formId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ subject: `${settings.to} opened: ${gift.title}`, message: answers(path, gift) }),
        keepalive: true,
        signal: abort.signal,
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  // A revisit to a locked gift only sends again if the first attempt never got through.
  async function report(gift, slot, revisit) {
    const backup = shareButton(gift);
    const sent = (revisit && store.wasSent()) || await send(gift);
    if (sent && settings.lockFirstGift) store.markSent();
    slot.replaceChildren(sent ? el('p', { textContent: share.sent }) : backup);
  }

  function giftPage(id, stop) {
    const copy = words('h2', unwrap.title, unwrap.taps[0]);
    const hint = copy.querySelector('p');
    hint.setAttribute('aria-live', 'polite');
    const present = el('button', { type: 'button', className: 'present', innerHTML: BOX });
    present.setAttribute('aria-label', 'Unwrap the present');
    const page = el('div', { className: 'gift' }, copy, present);
    let taps = 0;

    present.addEventListener('click', () => {
      if (stage.classList.contains('leaving') || page.classList.contains('opened')) return;
      taps += 1;
      if (taps >= unwrap.taps.length) { open(); return; }
      Sound.shake();
      navigator.vibrate?.(40);
      hint.textContent = unwrap.taps[taps];
      present.dataset.taps = Math.min(taps, 2);
      present.classList.remove('shake');
      void present.offsetWidth;
      present.classList.add('shake');
    });

    function open(quiet = false) {
      opened = id;
      if (settings.lockFirstGift) store.set(path);
      const card = giftCard(gifts[id]);
      page.classList.add('opened');
      present.classList.add('open');
      present.disabled = true;
      present.before(card);
      const slot = el('div', { className: 'report' });
      slot.setAttribute('aria-live', 'polite');
      present.after(slot);
      report(gifts[id], slot, quiet);
      updateBack();
      card.querySelector('h2').focus({ preventScroll: true });
      scrollTo(0, 0);
      Scene.travel({ stop, scene: 'gift', lit: 1, top: 0, bottom: innerHeight * 0.8, burst: 1 });
      if (quiet) return;
      Sound.finale();
      navigator.vibrate?.([60, 40, 120]);
      confetti(present.getBoundingClientRect());
    }
    page.open = open;
    return page;
  }

  /* ---------- turning the page ---------- */

  function frameScene(id, stop, instant) {
    const copy = stage.querySelector('.words'), choices = stage.querySelector('.choices');
    const total = path ? path.length + stepsLeft(id ?? STORY.start) : 1;
    return Scene.travel({
      stop,
      scene: !id ? 'snowman' : gifts[id] ? 'gift' : questions[id].scene,
      lit: opened ? 1 : path ? path.length / total : 0,
      top: copy.offsetTop + copy.offsetHeight,
      bottom: choices ? choices.offsetTop : innerHeight * 0.8,
      burst: opened ? 1 : 0,
      instant,
    });
  }

  function updateBack() {
    back.hidden = !path || (opened && settings.lockFirstGift);
    back.textContent = opened ? 'Start over' : 'Back';
  }

  async function show(nextPath, { instant = false } = {}) {
    const mine = ++turn;
    const before = locate(path).stop;
    const { id, stop, stale } = locate(nextPath);
    path = stale ? [] : nextPath;
    opened = null;
    stage.style.setProperty('--dir', Math.sign(stop - before) || 1);

    if (!instant) {
      stage.classList.add('leaving');
      await wait(380);
      if (mine !== turn) return;
    }
    const page = !id ? introPage() : gifts[id] ? giftPage(id, stop) : questionPage(questions[id]);
    stage.classList.remove('leaving');
    stage.classList.add('waiting');
    stage.replaceChildren(page);
    scrollTo(0, 0);
    updateBack();
    const arrived = frameScene(id, stop, instant);
    await (instant ? arrived : Promise.race([arrived, wait(1150)]));
    if (mine !== turn) return;
    stage.classList.remove('waiting');
    if (!instant) page.querySelector('h1, h2').focus({ preventScroll: true });
  }

  back.addEventListener('click', () => {
    if (opened) go([]);
    else go(path.length ? path.slice(0, -1) : null);
  });

  function labelSound() {
    sound.textContent = Sound.isOn() ? 'Sound on' : 'Sound off';
  }
  sound.addEventListener('click', () => { Sound.toggle(); labelSound(); });

  let resizing;
  addEventListener('resize', () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
      const { id, stop } = locate(path);
      if (!stage.classList.contains('leaving') && !stage.classList.contains('waiting')) frameScene(id, stop, true);
    }, 120);
  });

  /* ---------- confetti ---------- */

  function confetti(from) {
    if (calm) return;
    const canvas = document.getElementById('confetti'), ctx = canvas.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    const colors = ['#e0604f', '#f2b544', '#58b8a8', '#fff3dc', '#b3212f'];
    const bits = Array.from({ length: 170 }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.5, speed = h * (0.75 + Math.random() * 0.95);
      return { x: from.left + from.width / 2, y: from.top + from.height * 0.35, vx: Math.cos(angle) * speed * 0.7, vy: Math.sin(angle) * speed, size: 6 + Math.random() * 8, spin: Math.random() * 6, turn: (Math.random() - 0.5) * 12, color: colors[i % 5], shape: i % 3 };
    });
    let last = performance.now();
    (function tick(ms) {
      const dt = Math.min(0.04, Math.max(0, (ms - last) / 1000));
      last = ms;
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      bits.forEach((b) => {
        b.vy += h * 1.15 * dt;
        b.vx *= 1 - 1.1 * dt;
        b.vy = Math.min(b.vy, h * 0.42);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.spin += b.turn * dt;
        if (b.y > h + 20) return;
        alive = true;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.spin);
        ctx.scale(1, Math.cos(b.spin * 1.7));
        ctx.fillStyle = b.color;
        ctx.beginPath();
        if (b.shape === 0) ctx.rect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66);
        else if (b.shape === 1) ctx.arc(0, 0, b.size * 0.42, 0, 7);
        else for (let k = 0; k < 8; k++) { const r = k % 2 ? b.size * 0.22 : b.size * 0.8; ctx.lineTo(Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r); }
        ctx.fill();
        ctx.restore();
      });
      if (alive) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    })(last);
  }

  /* ---------- start ---------- */

  async function start() {
    labelSound();
    const found = problems();
    if (found.length) {
      document.body.prepend(el('pre', { className: 'broken', textContent: `story.js needs a fix:\n\n${found.map((p) => `- ${p}`).join('\n')}` }));
      return;
    }
    if (new URLSearchParams(location.search).has('reset')) {
      store.clear();
      history.replaceState({ path: null }, '', location.pathname);
    }
    await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);

    const kept = settings.lockFirstGift ? store.get() : null;
    const keptGift = Array.isArray(kept) ? locate(kept).id : null;
    if (gifts[keptGift]) {
      path = kept;
      stage.replaceChildren(giftPage(keptGift, locate(kept).stop));
      stage.firstChild.open(true);
      return;
    }
    const resumed = history.state?.path ?? null;
    history.replaceState({ path: resumed }, '');
    show(resumed, { instant: true });
  }
  start();
})();
