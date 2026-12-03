/* =========================================================
   KRAMPUS · Sonido
   Todos los sonidos se sintetizan en el navegador (Web Audio): no hay archivos de audio.
   El botón #soundBtn activa o silencia; la preferencia se guarda en el navegador.
   El navegador solo deja sonar audio después de un toque o clic de la persona: si la
   página entra sin ninguno (visita repetida), queda en silencio hasta tocar el botón.
   ========================================================= */
window.krampusSound = (function () {
  const KEY = "krampus_sonido";
  const AC = window.AudioContext || window.webkitAudioContext;
  const btn = document.getElementById("soundBtn");
  let ctx = null, master = null, noiseBuf = null;
  let wanted = localStorage.getItem(KEY) !== "0"; // por defecto, con sonido

  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.8;
      // compresor suave para que los golpes no saturen
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      master.connect(comp).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  const on = () => wanted && ctx && ctx.state === "running";

  function render() {
    if (!btn) return;
    const audible = wanted && (!ctx || ctx.state === "running");
    btn.setAttribute("aria-pressed", String(audible));
    btn.setAttribute("aria-label", audible ? "Silenciar sonido" : "Activar sonido");
    btn.classList.toggle("muted", !audible);
  }

  /* ---------- Piezas de síntesis ---------- */
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function noise(t, dur, { type = "bandpass", freq = 1000, q = 1, peak = 0.5, a = 0.005, sweep = null }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    env(g, t, a, peak, dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + a + dur + 0.05);
  }
  function tone(t, freq, dur, { type = "sine", peak = 0.3, a = 0.005, to = null }) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    env(g, t, a, peak, dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + a + dur + 0.05);
  }

  const sfx = {
    // pezuña contra el suelo: golpe seco y grave + chasquido
    step() {
      const t = ctx.currentTime;
      noise(t, 0.09, { type: "lowpass", freq: 900, peak: 0.55 });
      tone(t, 110, 0.12, { peak: 0.35, to: 55 });
      noise(t, 0.03, { type: "bandpass", freq: 3200, q: 2, peak: 0.18 });
    },
    // eslabones que chocan
    chain() {
      const t = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const ti = t + 0.02 + i * (0.035 + Math.random() * 0.04);
        tone(ti, 2400 + Math.random() * 2600, 0.12, { peak: 0.05 });
        noise(ti, 0.02, { type: "highpass", freq: 5000, peak: 0.05 });
      }
    },
    // gruñido grave al detenerse a mirar
    growl() {
      const t = ctx.currentTime, dur = 1.5;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator();
      o.type = "sawtooth"; o2.type = "sawtooth";
      o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(50, t + dur);
      o2.frequency.setValueAtTime(64.5, t); o2.frequency.linearRampToValueAtTime(51, t + dur);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = 380; f.Q.value = 4;
      const trem = ctx.createGain(), lfo = ctx.createOscillator(), lfoAmt = ctx.createGain();
      lfo.frequency.value = 23; lfoAmt.gain.value = 0.5; trem.gain.value = 0.5;
      lfo.connect(lfoAmt).connect(trem.gain);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
      g.gain.setValueAtTime(0.5, t + dur - 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(f);
      f.connect(trem).connect(g).connect(master);
      [o, o2, lfo].forEach((n) => { n.start(t); n.stop(t + dur + 0.05); });
      noise(t, dur, { type: "bandpass", freq: 300, q: 3, peak: 0.12, a: 0.3 });
    },
    // resoplido de vaho
    breath() {
      const t = ctx.currentTime;
      noise(t, 0.6, { type: "bandpass", freq: 1400, q: 0.8, peak: 0.16, a: 0.08, sweep: 600 });
    },
    // se deshace en humo: siseo que baja
    vanish() {
      const t = ctx.currentTime;
      noise(t, 1.6, { type: "lowpass", freq: 6000, q: 0.7, peak: 0.3, a: 0.15, sweep: 300 });
      tone(t, 90, 1.4, { type: "triangle", peak: 0.18, a: 0.1, to: 40 });
    },
    // el regalo brilla: zumbido brillante que sube
    glow() {
      const t = ctx.currentTime, dur = 1.9;
      [220, 330, 440.5].forEach((f, i) => tone(t + i * 0.12, f, dur, { peak: 0.07, a: 0.6, to: f * 2 }));
      noise(t, dur, { type: "bandpass", freq: 2000, q: 6, peak: 0.05, a: 0.8, sweep: 6000 });
    },
    // estalla en luz: campanazo + golpe grave
    burst() {
      const t = ctx.currentTime;
      tone(t, 70, 0.9, { peak: 0.6, to: 35 });
      noise(t, 0.5, { type: "lowpass", freq: 1800, peak: 0.4, sweep: 200 });
      [523.3, 784, 1046.5, 1568, 2093].forEach((f, i) =>
        tone(t + 0.01 * i, f, 2.4 - i * 0.3, { peak: 0.16 / (1 + i * 0.4), a: 0.004 }));
    },
    // se abre la bolsa: roce de tela + cadena + brillo
    open() {
      const t = ctx.currentTime;
      noise(t, 0.35, { type: "bandpass", freq: 2500, q: 0.6, peak: 0.2, a: 0.02, sweep: 900 });
      sfx.chain();
      [659.3, 987.8, 1318.5].forEach((f, i) => tone(t + 0.25 + i * 0.09, f, 1.4, { peak: 0.09 }));
    },
  };

  function play(name) {
    if (!on() || !sfx[name]) return;
    try { sfx[name](); } catch (e) { /* sin sonido si falla */ }
  }

  // activar dentro de un toque o clic (permiso del navegador)
  function unlock() {
    if (!wanted) return;
    const c = ensure();
    if (c) c.resume().then(render, render);
  }

  if (btn) {
    if (!AC) btn.hidden = true;
    btn.addEventListener("click", () => {
      const audible = wanted && ctx && ctx.state === "running";
      wanted = !audible;
      localStorage.setItem(KEY, wanted ? "1" : "0");
      if (wanted) unlock();
      else render();
    });
  }
  // el primer toque en la página (p. ej. "Sí, soy mayor de edad") desbloquea el audio
  addEventListener("pointerdown", unlock, { capture: true });
  addEventListener("keydown", unlock, { capture: true });
  // visita repetida: se intenta; si el navegador no deja, el botón queda en silencio
  if (wanted && AC) { ensure(); setTimeout(render, 300); }
  render();

  return { play };
})();
