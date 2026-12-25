/* Sleigh bells made from scratch. Each choice plays the next line of Jingle Bells. */
const Sound = (() => {
  const NOTES = { G4: 392, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
  const PHRASES = [
    [['E5', 1], ['E5', 1], ['E5', 2]],
    [['E5', 1], ['E5', 1], ['E5', 2]],
    [['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 3]],
  ];
  const FINALE = [['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4]];
  const BEAT = 0.23;
  let ctx, out, on = true;
  try { on = localStorage.getItem('present-sound') !== 'off'; } catch { /* storage blocked */ }

  function ready() {
    if (!on) return false;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    if (!ctx) {
      ctx = new Audio();
      out = ctx.createGain();
      out.gain.value = 0.28;
      out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function bell(freq, at, loud = 1) {
    [[1, 0.5, 1.3], [2.76, 0.2, 0.7], [5.4, 0.09, 0.35]].forEach(([ratio, level, ring]) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = freq * ratio;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level * loud, at + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + ring);
      osc.connect(gain).connect(out);
      osc.start(at);
      osc.stop(at + ring);
    });
  }

  function play(notes) {
    if (!ready()) return;
    let at = ctx.currentTime + 0.04;
    notes.forEach(([note, beats]) => { bell(NOTES[note], at); at += beats * BEAT; });
  }

  return {
    phrase: (n) => play(PHRASES[n % PHRASES.length]),
    finale: () => play(FINALE),
    shake() {
      if (!ready()) return;
      for (let i = 0; i < 7; i++) bell(2100 + Math.random() * 900, ctx.currentTime + i * 0.065, 0.32);
    },
    isOn: () => on,
    toggle() {
      on = !on;
      try { localStorage.setItem('present-sound', on ? 'on' : 'off'); } catch { /* storage blocked */ }
      if (on) this.shake();
      else if (ctx) ctx.suspend();
      return on;
    },
  };
})();
