/* The snowy world behind everything. One canvas, all shapes drawn in code. */
const Scene = (() => {
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;

  const INK = '#20101c', CREAM = '#fff3dc', RED = '#b3212f', CORAL = '#e0604f', GOLD = '#f2b544', TEAL = '#1f7d74', PINE = '#14594e';
  const BULBS = [CORAL, GOLD, '#58b8a8', CREAM];

  // sky = outer sky (sits behind the text, so keep it dark), glow = around the moon, snow = tint of the hills
  const PALETTES = {
    snowman: { sky: '#1b2148', glow: '#c9525a', moon: '#ffd9a0', snow: '#dfe6f5', aurora: 0 },
    signpost: { sky: '#162a55', glow: '#dd7a4c', moon: '#ffdf9e', snow: '#e8e6ee', aurora: 0 },
    cabin: { sky: '#4a1024', glow: '#dc5a3c', moon: '#ffcf7d', snow: '#fbe3d4', aurora: 0 },
    camp: { sky: '#0b3338', glow: '#38958a', moon: '#ffe9b8', snow: '#dcefe9', aurora: 0 },
    tree: { sky: '#0f2f28', glow: '#5a9a55', moon: '#ffe08a', snow: '#e8f2e2', aurora: 0 },
    village: { sky: '#17264f', glow: '#e79a4b', moon: '#fff0c2', snow: '#e6e8f4', aurora: 0 },
    pond: { sky: '#0e2a52', glow: '#5aa9cc', moon: '#f7fbff', snow: '#e4f2fa', aurora: 0 },
    summit: { sky: '#081c33', glow: '#21727c', moon: '#e8fff2', snow: '#d8eef0', aurora: 1 },
    gift: { sky: '#3d0c1e', glow: '#b8303a', moon: '#ffd27a', snow: '#fde6dc', aurora: 0 },
  };

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const mod = (n, m) => ((n % m) + m) % m;
  const rand = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const toPalette = (name) => {
    const p = PALETTES[name];
    return { sky: rgb(p.sky), glow: rgb(p.glow), moon: rgb(p.moon), snow: rgb(p.snow), aurora: p.aurora };
  };
  const mixPalette = (a, b, t) => ({
    sky: mix(a.sky, b.sky, t), glow: mix(a.glow, b.glow, t), moon: mix(a.moon, b.moon, t),
    snow: mix(a.snow, b.snow, t), aurora: lerp(a.aurora, b.aurora, t),
  });

  let W = 0, H = 0, T = 0, last = 0;
  let pal = toPalette('snowman');
  const props = new Map([[0, 'snowman']]);
  const now = { stop: 0, horizon: 0, scale: 1, lit: 0, burst: 0 };
  let trip = null;
  let wordsEnd = 0;

  const step = () => W * 1.25 + 560;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ---------- drawing helpers ---------- */

  const fill = (c) => { ctx.fillStyle = c; ctx.fill(); };
  const line = (c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };
  const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const disc = (x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); fill(c); };
  const oval = (x, y, rx, ry, c, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); fill(c); };
  const poly = (c, ...pts) => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    fill(c);
  };
  const stroke = (c, w, ...pts) => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    line(c, w);
  };
  function spark(x, y, r, c, points = 4, pinch = 0.16) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (i * Math.PI) / points - Math.PI / 2, d = i % 2 ? r * pinch : r;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    fill(c);
  }
  function halo(x, y, r, c, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(c, a));
    g.addColorStop(1, css(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const flicker = (seed, speed = 2) => 0.75 + 0.25 * Math.sin(T * speed + seed * 9);

  /* ---------- trees ---------- */

  function tree(x, y, h, seed, haze, depth) {
    const base = [PINE, TEAL, '#0d4350', RED, '#39794a', GOLD][Math.floor(rand(seed) * (depth > 0.7 ? 5.4 : 3))];
    const c = css(mix(rgb(base), haze, 1 - depth));
    const accent = css(mix(rgb(base === GOLD || base === RED ? CREAM : '#9fd0b8'), haze, 1 - depth * 0.8), 0.75);
    const w = h * 0.4, kind = Math.floor(rand(seed + 5) * 3);
    ctx.save();
    ctx.translate(x, y);
    box(-h * 0.018, -h * 0.2, h * 0.036, h * 0.24, css(mix(rgb('#3a1c22'), haze, 1 - depth)));
    if (kind === 0) {
      for (let i = 0; i < 3; i++) {
        const top = -h * (1 - i * 0.25), bottom = -h * (0.56 - i * 0.22), half = w * (0.27 + i * 0.12);
        poly(c, 0, top, half, bottom, -half, bottom);
        poly(css(pal.snow, 0.85 * depth), 0, top, half * 0.38, top + (bottom - top) * 0.38, half * 0.1, top + (bottom - top) * 0.3, -half * 0.12, top + (bottom - top) * 0.46, -half * 0.38, top + (bottom - top) * 0.38);
      }
    } else if (kind === 1) {
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.quadraticCurveTo(w * 0.72, -h * 0.35, 0, -h * 0.08);
      ctx.quadraticCurveTo(-w * 0.72, -h * 0.35, 0, -h);
      fill(c);
      if (depth > 0.5) {
        stroke(accent, h * 0.011, 0, -h * 0.9, 0, 0);
        for (let i = 0; i < 4; i++) {
          const by = -h * (0.24 + i * 0.13), r = w * (0.24 - i * 0.035);
          stroke(accent, h * 0.011, -r, by - r * 0.8, 0, by, r, by - r * 0.8);
        }
      }
    } else {
      poly(c, 0, -h, w * 0.42, -h * 0.1, -w * 0.42, -h * 0.1);
      if (depth > 0.5) {
        for (let i = 1; i < 5; i++) {
          const by = -h * (1 - i * 0.18), r = w * 0.42 * ((i * 0.18) / 0.9);
          stroke(accent, h * 0.013, -r, by, r, by);
        }
      }
    }
    ctx.restore();
  }

  /* ---------- landmarks: origin at the base, y goes up as negative ---------- */

  const snowCap = (x, y, w, h = 7) => { ctx.beginPath(); ctx.ellipse(x, y, w / 2, h, 0, Math.PI, TAU); fill(css(pal.snow)); };
  const litWindow = (x, y, w, h, seed) => {
    box(x, y, w, h, GOLD);
    box(x, y, w, h, `rgba(255,243,220,${0.35 * flicker(seed, 1.3)})`);
    box(x + w / 2 - 1, y, 2, h, INK);
    box(x, y + h / 2 - 1, w, 2, INK);
  };

  const LANDMARKS = {
    snowman() {
      const nod = Math.sin(T * 1.4) * 0.04;
      disc(0, -34, 42, CREAM);
      disc(0, -92, 30, CREAM);
      stroke(INK, 4, -26, -100, -62, -124 + Math.sin(T * 5) * 6);
      stroke(INK, 4, 26, -96, 58, -76);
      [-84, -98].forEach((y) => disc(0, y, 3.4, INK));
      ctx.save();
      ctx.translate(0, -118);
      ctx.rotate(nod);
      disc(0, -16, 23, CREAM);
      const blink = mod(T, 4.2) < 0.13 ? 0.6 : 3.2;
      oval(-8, -21, 3.2, blink, INK);
      oval(8, -21, 3.2, blink, INK);
      poly('#e8763a', 0, -17, 28, -11, 0, -10);
      box(-24, -38, 48, 6, INK);
      box(-16, -72, 32, 36, INK);
      box(-16, -47, 32, 9, RED);
      ctx.restore();
      box(-24, -122, 48, 11, RED);
      poly(RED, 8, -114, 22, -114, 28, -74, 13, -72);
      stroke(CREAM, 3, 11, -84, 26, -86);
    },
    signpost() {
      box(-6, -168, 12, 172, '#4b2730');
      const board = (y, dir, c, w) => {
        poly(c, -20 * dir, y, w * dir, y, (w + 20) * dir, y + 17, w * dir, y + 34, -20 * dir, y + 34);
        ctx.beginPath(); ctx.ellipse((w / 2 - 10) * dir, y + 1, w / 2 + 10, 6, 0, Math.PI, TAU); fill(css(pal.snow));
        [0.2, 0.45, 0.7].forEach((t, i) => box(dir * w * t - 8, y + 15, i === 1 ? 20 : 14, 4, CREAM));
      };
      board(-150, -1, RED, 78);
      board(-104, 1, PINE, 84);
      snowCap(0, -167, 22, 9);
      const lx = -40, ly = -70 + Math.sin(T * 1.7) * 1.5;
      stroke(INK, 3, 0, -98, lx, -98, lx, ly - 14);
      halo(lx, ly, 62, rgb(GOLD), 0.5 * flicker(1, 7));
      box(lx - 10, ly - 13, 20, 28, INK);
      box(lx - 6, ly - 8, 12, 18, GOLD);
    },
    cabin() {
      for (let i = 0; i < 5; i++) {
        const t = mod(T * 0.16 + i / 5, 1);
        disc(58 + Math.sin(t * 5 + i) * 8 + t * 26, -176 - t * 78, 6 + t * 15, `rgba(255,243,220,${0.42 * (1 - t)})`);
      }
      box(46, -172, 24, 60, '#7a3a35');
      snowCap(58, -171, 32, 8);
      box(-92, -86, 184, 92, '#6d2f2a');
      for (let i = 0; i < 5; i++) box(-92, -72 + i * 17, 184, 2.5, '#52201f');
      poly('#3b1722', -114, -80, 0, -176, 114, -80);
      poly(css(pal.snow), -122, -80, 0, -184, 122, -80, 103, -80, 0, -164, -103, -80);
      disc(0, -112, 14, INK);
      disc(0, -112, 11, GOLD);
      halo(0, -40, 130, rgb(GOLD), 0.28 * flicker(2, 5));
      litWindow(-74, -62, 36, 34, 1);
      litWindow(38, -62, 36, 34, 4);
      box(-19, -66, 38, 72, PINE);
      ctx.beginPath(); ctx.arc(0, -42, 10, 0, TAU); line('#6fae6a', 6);
      poly(CORAL, 0, -31, -8, -26, -8, -36);
      poly(CORAL, 0, -31, 8, -26, 8, -36);
    },
    camp() {
      poly('#d9503f', -122, 4, -56, -112, 10, 4);
      poly('#a62c33', -56, -112, 10, 4, -20, 4);
      poly('#3b1722', -88, 4, -56, -76, -28, 4);
      poly(css(pal.snow), -56, -118, -43, -90, -53, -94, -60, -84, -70, -92);
      const fx = 48, wag = Math.sin(T * 14) * 0.35;
      halo(fx, -20, 120, rgb('#ffb052'), 0.45 * flicker(3, 9));
      stroke('#4b2730', 8, fx - 24, 4, fx + 22, -7);
      stroke('#6b3a34', 8, fx + 24, 4, fx - 22, -7);
      [[1, '#e0604f', 50], [0.66, '#f2944a', 38], [0.36, '#ffe9a8', 24]].forEach(([w, c, h], i) => {
        const lick = Math.sin(T * 9 + i * 2) * 5, tall = h + Math.sin(T * 11 + i) * 5;
        ctx.beginPath();
        ctx.moveTo(fx - 20 * w, -6);
        ctx.quadraticCurveTo(fx - 20 * w, -tall * 0.6, fx + lick, -tall - 8);
        ctx.quadraticCurveTo(fx + 22 * w, -tall * 0.5, fx + 20 * w, -6);
        fill(c);
      });
      ctx.save();
      ctx.translate(110, 2);
      ctx.save(); ctx.translate(17, -20); ctx.rotate(-0.7 + wag); oval(0, -9, 4, 12, CREAM); ctx.restore();
      oval(2, -14, 18, 13, CREAM);
      box(-11, -8, 6, 12, CREAM);
      box(9, -8, 6, 12, CREAM);
      disc(-13, -31, 13, CREAM);
      oval(-5, -34, 5, 10, '#8a4a34', -0.4);
      oval(-22, -27, 7, 5, CREAM);
      disc(-28, -29, 2.6, INK);
      disc(-15, -34, 2, INK);
      box(-19, -21, 15, 5, RED);
      ctx.restore();
    },
    tree() {
      box(-11, -30, 22, 36, '#4b2730');
      for (let i = 3; i >= 0; i--) {
        const top = -214 + i * 40, bottom = top + 84, half = 40 + i * 20;
        poly(i % 2 ? '#19705c' : PINE, 0, top, half, bottom, -half, bottom);
        ctx.beginPath();
        ctx.moveTo(-half * 0.86, bottom - 10);
        ctx.quadraticCurveTo(0, bottom + 9, half * 0.86, bottom - 10);
        line(GOLD, 3);
        for (let b = 0; b < 3 + i; b++) {
          const t = (b + 0.5) / (3 + i) * 2 - 1, bx = t * half * 0.8, by = bottom - 6 + (1 - t * t) * 7;
          const c = BULBS[(b + i) % 4];
          halo(bx, by, 17, rgb(c), 0.55 * flicker(b * 3 + i, 3));
          disc(bx, by, 5.6, c);
        }
      }
      halo(0, -216, 62, rgb('#ffe9a8'), 0.6 * flicker(1, 2));
      spark(0, -216, 24, '#ffe08a', 5, 0.42);
      const parcel = (x, w, h, c, r) => { box(x, 4 - h, w, h, c); box(x + w / 2 - 4, 4 - h, 8, h, r); disc(x + w / 2 - 6, 1 - h, 5, r); disc(x + w / 2 + 6, 1 - h, 5, r); };
      parcel(-94, 52, 44, RED, GOLD);
      parcel(-36, 34, 26, CREAM, RED);
      parcel(48, 44, 34, GOLD, PINE);
    },
    village() {
      const house = (x, w, h, c, roof, seed) => {
        box(x, -h, w, h + 6, c);
        poly(css(pal.snow), x - 7, -h, x + w / 2, -h - roof, x + w + 7, -h);
        poly(INK, x + 5, -h, x + w / 2, -h - roof + 13, x + w - 5, -h);
        const rows = Math.floor((h - 40) / 32);
        for (let r = 0; r < rows; r++) [0.16, 0.58].forEach((t, i) => litWindow(x + w * t, -h + 12 + r * 32, w * 0.27, 19, seed + r * 2 + i));
        box(x + w / 2 - 8, -26, 16, 32, INK);
      };
      house(-138, 54, 92, TEAL, 34, 1);
      house(80, 56, 100, '#c9503f', 38, 5);
      house(-82, 50, 126, RED, 30, 9);
      house(28, 50, 76, GOLD, 40, 13);
      box(-30, -160, 56, 166, '#35456f');
      poly(css(pal.snow), -38, -158, -2, -226, 34, -158);
      poly(INK, -24, -158, -2, -204, 20, -158);
      disc(-2, -132, 17, CREAM);
      stroke(INK, 3, -2, -132, -2, -144);
      stroke(INK, 3, -2, -132, -2 + Math.sin(T * 0.4) * 9, -132 - Math.cos(T * 0.4) * 9);
      litWindow(-18, -98, 32, 40, 17);
      box(-15, -36, 26, 42, INK);
      ctx.beginPath(); ctx.moveTo(-138, -78); ctx.quadraticCurveTo(-85, -42, -30, -84); ctx.moveTo(26, -84); ctx.quadraticCurveTo(82, -36, 136, -80); line(INK, 2);
      for (let i = 0; i < 10; i++) {
        const left = i < 5, t = ((i % 5) + 0.5) / 5, a = left ? [-138, -78, -85, -42, -30, -84] : [26, -84, 82, -36, 136, -80], u = 1 - t;
        const x = u * u * a[0] + 2 * u * t * a[2] + t * t * a[4], y = u * u * a[1] + 2 * u * t * a[3] + t * t * a[5];
        halo(x, y + 4, 13, rgb(BULBS[i % 4]), 0.5 * flicker(i, 3));
        disc(x, y + 4, 4, BULBS[i % 4]);
      }
    },
    pond() {
      poly(PINE, -128, 0, -110, -96, -92, 0);
      poly(TEAL, 96, 0, 118, -120, 140, 0);
      stroke('#4b2730', 5, -78, 2, -78, -98);
      halo(-78, -104, 56, rgb(GOLD), 0.5 * flicker(4, 2));
      disc(-78, -104, 11, '#ffe9a8');
      snowCap(-78, -112, 22, 6);
    },
    summit() {
      poly('#1d4258', -170, 10, -30, -196, 30, -112, 66, -146, 172, 10);
      poly('#14314a', -30, -196, 30, -112, 66, -146, 172, 10, 10, 10, -12, -80);
      poly(css(pal.snow), -30, -196, -64, -146, -46, -152, -36, -132, -22, -150, -8, -134, 0, -154);
      poly(css(pal.snow), 66, -146, 46, -127, 60, -130, 70, -116, 84, -121);
      stroke(INK, 2.5, -30, -190, 420, -20);
      stroke(INK, 5, -30, -196, -30, -224);
      const flap = Math.sin(T * 4) * 4;
      poly(CORAL, -30, -224, 2, -215 + flap, -30, -206);
      const t = 0.5 - 0.5 * Math.cos(T * 0.35), gx = lerp(4, 150, t), gy = -190 + ((gx + 30) / 450) * 170;
      stroke(INK, 3, gx, gy, gx, gy + 14);
      box(gx - 19, gy + 13, 38, 32, RED);
      box(gx - 14, gy + 18, 28, 13, GOLD);
      snowCap(gx, gy + 14, 40, 6);
    },
    gift() {},
  };

  function penguin(x, y, s, face, scarf) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * face, s);
    oval(0, 3, 17, 4, 'rgba(14,42,82,.25)');
    ctx.rotate(0.13);
    ctx.save(); ctx.translate(-11, -29); ctx.rotate(0.9 + Math.sin(T * 3 + x * 0.02) * 0.2); oval(0, 9, 4.5, 13, INK); ctx.restore();
    oval(0, -21, 14, 21, INK);
    oval(4, -18, 9.5, 16, CREAM);
    disc(1, -44, 11, INK);
    oval(6, -43, 6, 7, CREAM);
    disc(6, -45, 1.9, INK);
    poly('#f2944a', 10, -44, 20, -40, 10, -38);
    box(-9, -36, 20, 6, scarf);
    poly(scarf, -7, -36, -26, -40 + Math.sin(T * 8) * 3, -24, -32 + Math.sin(T * 8) * 3, -7, -30);
    stroke('#8d9bb0', 2.5, -7, 2, 10, 2);
    ctx.restore();
  }

  // Drawn after the ground, so they lie on top of the snow.
  const ON_SNOW = {
    pond() {
      oval(6, 40, 150, 30, css(mix(pal.snow, pal.glow, 0.45)));
      oval(6, 38, 142, 26, css(mix(rgb('#cfeaf5'), pal.glow, 0.18)));
      ctx.save();
      ctx.beginPath(); ctx.ellipse(6, 38, 142, 26, 0, 0, TAU); ctx.clip();
      ctx.beginPath(); ctx.ellipse(-24, 38, 66, 11, 0, 0, TAU); ctx.moveTo(108, 36); ctx.ellipse(52, 36, 56, 9, 0, 0, TAU);
      line('rgba(255,255,255,.75)', 2);
      ctx.restore();
      const skaters = [[T * 0.9, RED], [T * 0.9 + Math.PI, GOLD]].map(([a, c]) => ({ x: 6 + Math.sin(a) * 96, y: 38 + Math.sin(a * 2) * 12, face: Math.cos(a) >= 0 ? 1 : -1, c }));
      skaters.sort((a, b) => a.y - b.y).forEach((p) => penguin(p.x, p.y, 0.95 + (p.y - 38) * 0.008, p.face, p.c));
    },
  };

  /* ---------- sleigh ---------- */

  function sleigh(moonY, r) {
    const t = mod(T + 3, 17) / 8;
    if (t > 1) return;
    const x = lerp(-320, W + 160, t), y = moonY - r * 0.42 - Math.sin(t * Math.PI) * 46;
    const c = css(mix(pal.sky, [0, 0, 0], 0.45));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lerp(-0.13, 0.13, t));
    ctx.scale(0.8 * now.scale, 0.8 * now.scale);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const g = Math.sin(T * 9 + i * 1.7), dx = 82 + i * 50, dy = g * 3 - i * 3;
      oval(dx, dy, 14, 6.5, c);
      stroke(c, 5.5, dx + 11, dy - 3, dx + 19, dy - 15);
      oval(dx + 23, dy - 17, 7, 4, c, 0.3);
      stroke(c, 1.8, dx + 19, dy - 19, dx + 15, dy - 32, dx + 21, dy - 37);
      stroke(c, 1.8, dx + 16, dy - 27, dx + 9, dy - 32);
      stroke(c, 2.6, dx + 9, dy + 3, dx + 17 + g * 5, dy + 11, dx + 15 + g * 7, dy + 18);
      stroke(c, 2.6, dx - 9, dy + 3, dx - 15 - g * 5, dy + 11, dx - 19 - g * 4, dy + 18);
      if (i === 2) { disc(dx + 30, dy - 16, 3, CORAL); halo(dx + 30, dy - 16, 18, rgb(CORAL), 0.7); }
    }
    stroke(c, 1.6, 30, -6, 215, -14);
    poly(c, -32, -20, -24, 8, 26, 8, 36, -10, 24, -4, -8, -4, -14, -22);
    stroke(c, 2.6, -36, 17, 32, 17, 41, 9);
    disc(4, -14, 11, c);
    disc(7, -29, 6.5, c);
    poly(c, 0, -31, 13, -33, -7, -46);
    oval(-18, -20, 13, 15, c);
    ctx.restore();
  }

  /* ---------- garland: one bulb lights up at a time as she gets closer ---------- */

  function garland() {
    const swags = Math.max(2, Math.round(W / 230)), per = 5, wide = W / swags, sag = 26;
    const at = (n) => { const u = mod(n, 1); return [n * wide, 6 + sag * 4 * u * (1 - u)]; };
    ctx.beginPath();
    for (let n = 0; n <= swags; n += 0.05) ctx.lineTo(...at(n));
    line(INK, 2.5);
    const total = swags * per;
    for (let i = 0; i < total; i++) {
      const [x, y] = at((i + 0.5) / per);
      const on = Math.max(0, Math.min(1, now.lit * total - i)), c = rgb(BULBS[i % 4]);
      const glow = on * (now.lit > 0.99 ? 0.62 + 0.38 * Math.sin(T * 5 + i * Math.PI) : flicker(i, 1.5));
      if (on) halo(x, y + 12, 30, c, 0.6 * glow);
      box(x - 3.2, y - 1, 6.4, 6, INK);
      ctx.beginPath();
      ctx.moveTo(x - 3.5, y + 4);
      ctx.bezierCurveTo(x - 10, y + 11, x - 5, y + 19, x, y + 23);
      ctx.bezierCurveTo(x + 5, y + 19, x + 10, y + 11, x + 3.5, y + 4);
      fill(css(mix(mix(c, pal.sky, 0.72), c, on * (0.6 + 0.4 * glow))));
    }
  }

  /* ---------- frame ---------- */

  function hill(cam, par, base, amp, freq, seed, color) {
    const y = (wx) => base + amp * (Math.sin(wx * freq + seed) + 0.45 * Math.sin(wx * freq * 2.3 + seed * 2));
    ctx.beginPath();
    ctx.moveTo(0, H + 1);
    for (let x = 0; x <= W + 12; x += 12) ctx.lineTo(x, y(x - W / 2 + cam * par));
    ctx.lineTo(W + 12, H + 1);
    fill(color);
    return y;
  }

  function forest(cam, par, y, gap, minH, maxH, seed, haze, depth, clearing) {
    const left = cam * par - W / 2;
    for (let i = Math.floor(left / gap) - 1; i * gap < left + W + gap; i++) {
      const key = i * 3.1 + seed, wx = (i + rand(key) * 0.7) * gap;
      if (rand(key + 1) < 0.2) continue;
      if (clearing && Math.abs(wx - Math.round(wx / step()) * step()) < clearing) continue;
      tree(wx - left, y(wx) + 3, lerp(minH, maxH, rand(key + 2)), key, haze, depth);
    }
  }

  function draw() {
    const s = now.scale, hz = now.horizon, cam = now.stop * step(), moving = trip ? Math.sin(Math.PI * trip.t) : 0;
    const drift = trip ? trip.dir * moving * -46 : 0;
    const mx = W / 2 + drift, my = hz - 92 * s, r = 74 * s;

    box(0, 0, W, H, css(pal.sky));
    for (let i = 5; i >= 1; i--) disc(mx, my, r + i * i * 7 * s + i * 24 * s, css(mix(pal.sky, pal.glow, [0, 0.92, 0.66, 0.42, 0.24, 0.1][i])));

    if (now.burst > 0.01) {
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(T * 0.07);
      const far = Math.hypot(W, H);
      for (let i = 0; i < 16; i++) {
        ctx.rotate(TAU / 16);
        poly(css(pal.moon, 0.17 * now.burst), 0, 0, far, -far * 0.09, far, far * 0.09);
      }
      ctx.restore();
    }

    const stars = Math.round((W * H) / 9500);
    for (let i = 0; i < stars; i++) {
      const x = mod(rand(i) * W - cam * 0.03, W), y = rand(i + 400) * hz * 0.95, a = flicker(i, 1 + rand(i + 9) * 2);
      if (Math.hypot(x - mx, y - my) < r * 1.5) continue;
      if (i % 6 === 0) spark(x, y, 5 + rand(i + 50) * 6, css(pal.moon, 0.55 * a));
      else disc(x, y, 0.8 + rand(i + 70), css(pal.moon, 0.6 * a));
    }

    if (pal.aurora > 0.01) {
      ['#4fe0a5', '#58c7d8', '#a6f0b0'].forEach((c, k) => {
        const g = ctx.createLinearGradient(0, hz * 0.12, 0, hz * 0.85);
        g.addColorStop(0, css(rgb(c), 0));
        g.addColorStop(0.7, css(rgb(c), 0.3 * pal.aurora));
        g.addColorStop(1, css(rgb(c), 0));
        ctx.beginPath();
        const wave = (x, o) => hz * (0.42 + k * 0.1) + Math.sin(x * 0.006 + T * 0.3 + k * 2) * 42 + Math.sin(x * 0.013 - T * 0.2 + k) * 20 + o;
        for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, wave(x, -hz * 0.26));
        for (let x = W + 20; x >= 0; x -= 20) ctx.lineTo(x, wave(x, hz * 0.14));
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
      });
    }

    disc(mx, my, r, css(pal.moon));
    disc(mx - r * 0.34, my - r * 0.24, r * 0.17, css(mix(pal.moon, pal.glow, 0.16)));
    disc(mx + r * 0.3, my - r * 0.46, r * 0.1, css(mix(pal.moon, pal.glow, 0.16)));
    if (!calm.matches) sleigh(my, r);

    const haze = mix(pal.sky, pal.glow, 0.4);
    hill(cam, 0.14, hz - 34 * s, 22 * s, 0.006, 1, css(mix(haze, pal.snow, 0.08)));
    const back = hill(cam, 0.34, hz - 14 * s, 11 * s, 0.008, 4, css(mix(haze, pal.snow, 0.26)));
    forest(cam, 0.34, back, 44 * s, 34 * s, 66 * s, 100, haze, 0.38);
    const middle = hill(cam, 0.62, hz + 2 * s, 9 * s, 0.007, 2, css(mix(haze, pal.snow, 0.5)));
    forest(cam, 0.62, middle, 74 * s, 66 * s, 112 * s, 300, haze, 0.72);

    const spots = [];
    props.forEach((name, stop) => {
      const x = W / 2 + stop * step() - cam;
      if (x > -480 * s && x < W + 480 * s) spots.push([name, x]);
    });
    const place = (table) => spots.forEach(([name, x]) => {
      if (!table[name]) return;
      ctx.save();
      ctx.translate(x, hz + 14 * s);
      ctx.scale(s, s);
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
      table[name]();
      ctx.restore();
    });
    forest(cam, 1, () => hz + 12 * s, 96 * s, 120 * s, 178 * s, 700, haze, 1, 215 * s);
    place(LANDMARKS);
    hill(cam, 1, hz + 13 * s, 3.4 * s, 0.009, 0, css(mix(haze, pal.snow, 0.84)));
    place(ON_SNOW);
    hill(cam, 1.3, hz + 86 * s, 10 * s, 0.006, 3, css(mix(haze, pal.snow, 0.95)));

    const flakes = Math.min(150, Math.round(W / 7) + 40);
    for (let i = 0; i < flakes; i++) {
      const d = 0.4 + rand(i + 900) * 0.9;
      const x = mod(rand(i + 910) * W - cam * d * 0.9 + Math.sin(T * 0.7 + i) * 16, W + 12) - 6;
      const y = mod(rand(i + 920) * H + T * 34 * d, H + 12) - 6;
      disc(x, y, 1 + d * 1.7, `rgba(255,250,240,${(0.35 + d * 0.38) * (y < wordsEnd ? 0.4 : 1)})`);
    }
    garland();
  }

  function frame(ms) {
    const dt = Math.min(0.05, (ms - last) / 1000);
    last = ms;
    if (!calm.matches) T += dt;
    if (trip) {
      trip.t = Math.min(1, trip.t + dt / trip.seconds);
      const e = ease(trip.t);
      Object.keys(trip.to).forEach((k) => { now[k] = lerp(trip.from[k], trip.to[k], e); });
      pal = mixPalette(trip.fromPal, trip.toPal, e);
      if (trip.t === 1) { const done = trip.done; trip = null; done(); }
    }
    draw();
    requestAnimationFrame(frame);
  }

  /* Move to a view. The horizon and landmark size fit the gap between the words and the choices. */
  function travel({ stop, scene, lit, top, bottom, burst = 0, instant = false }) {
    const room = scene === 'pond' ? 104 : 34;
    const horizon = Math.min(Math.max(bottom - room, H * 0.42), H * 0.84);
    const scale = Math.min(1.7, W / 290, Math.max(0.36, (horizon - top) / 252));
    wordsEnd = scene === 'gift' ? 0 : top;
    const settle = scene === 'gift' ? H * 0.8 : horizon;
    props.set(stop, scene);
    if (trip) trip.done();
    const to = { stop, horizon: settle, scale, lit, burst }, dir = Math.sign(stop - now.stop);
    if (instant || calm.matches) {
      if (!now.horizon || instant) { Object.assign(now, to); pal = toPalette(scene); trip = null; return Promise.resolve(); }
      now.stop = stop;
    }
    return new Promise((done) => {
      trip = { t: 0, dir, seconds: calm.matches ? 0.4 : dir ? 1.7 : 0.9, from: { ...now }, to, fromPal: pal, toPal: toPalette(scene), done };
    });
  }

  addEventListener('resize', resize);
  resize();
  requestAnimationFrame((ms) => { last = ms; frame(ms); });

  return { travel, names: Object.keys(LANDMARKS).filter((n) => n !== 'gift') };
})();
