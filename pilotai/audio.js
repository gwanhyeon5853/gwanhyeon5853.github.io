/* ============================================================
   PilotAi · 소리
   녹음 파일 없이 브라우저가 직접 합주 소리를 만듭니다.
   - 현악 패드 + 피아노 아르페지오 + 첼로 + 바이올린 선율 (캐논 코드 진행, 파헬벨의 캐논은 공개 도메인 곡)
   - 긴장도(urgency)가 올라가면 템포가 느린 곡(약 54 BPM)에서 약 100 BPM까지 천천히 빨라집니다.
   - 버튼·슬라이더 소리는 하프를 튕기는 소리입니다.
   ============================================================ */
(() => {
  "use strict";
  const PA = (window.PA = window.PA || {});

  let ctx = null, master = null, dry = null, wet = null, rev = null, comp = null;
  let on = false, timer = null, offTimer = null, nextT = 0, step = 0, urg = 0, urgTarget = 0;

  const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function makeIR(c, sec, decay) {
    const rate = c.sampleRate, len = Math.floor(rate * sec), buf = c.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    master = ctx.createGain(); master.gain.value = 0;
    dry = ctx.createGain(); dry.gain.value = 0.8;
    wet = ctx.createGain(); wet.gain.value = 0.55;
    rev = ctx.createConvolver(); rev.buffer = makeIR(ctx, 3.0, 2.4);
    dry.connect(master); rev.connect(wet); wet.connect(master); master.connect(comp); comp.connect(ctx.destination);
    return ctx;
  }

  const out = (node, send = 0.5) => {
    node.connect(dry);
    const s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(rev);
  };

  /* ---------- 악기들 ---------- */
  function piano(m, t, vel = 0.5, dur = 1.8) {
    const f = NOTE(m), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = Math.min(9000, f * (4 + urg * 3));
    [[1, 1], [2, 0.34], [3, 0.14], [4, 0.06]].forEach(([k, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * k * (k > 1 ? 1.0008 : 1); og.gain.value = a;
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.1);
    });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel * 0.3, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vel * 0.07, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); out(g, 0.5);
  }

  function strings(ms, t, dur, vel = 0.5) {
    ms.forEach((m) => {
      const f = NOTE(m);
      [-7, 7].forEach((cents) => {
        const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.value = f; o.detune.value = cents;
        lp.type = "lowpass"; lp.frequency.value = 650 + urg * 800; lp.Q.value = 0.4;
        const peak = vel * 0.045;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + Math.min(1.1, dur * 0.4));
        g.gain.setValueAtTime(peak, t + dur * 0.72);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.7);
        o.connect(lp); lp.connect(g); out(g, 0.65); o.start(t); o.stop(t + dur + 0.8);
      });
    });
  }

  function cello(m, t, dur, vel = 0.5) {
    const f = NOTE(m), o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.value = f; o2.type = "sine"; o2.frequency.value = f;
    lp.type = "lowpass"; lp.frequency.value = 520 + urg * 300;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel * 0.1, t + 0.12);
    g.gain.setValueAtTime(vel * 0.1, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    o.connect(lp); o2.connect(lp); lp.connect(g); out(g, 0.35);
    o.start(t); o2.start(t); o.stop(t + dur + 0.4); o2.stop(t + dur + 0.4);
  }

  function violin(m, t, dur, vel = 0.5) {
    const f = NOTE(m), o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "triangle"; o.frequency.value = f;
    lfo.frequency.value = 5.3 + urg * 0.8; lg.gain.value = f * 0.0055; lfo.connect(lg); lg.connect(o.frequency);
    lp.type = "lowpass"; lp.frequency.value = 2600 + urg * 1400;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel * 0.1, t + 0.1);
    g.gain.setValueAtTime(vel * 0.1, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);
    o.connect(lp); lp.connect(g); out(g, 0.55);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.4); lfo.stop(t + dur + 0.4);
  }

  function timpani(t, vel = 0.5) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel * 0.16, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(g); out(g, 0.3); o.start(t); o.stop(t + 0.6);
  }

  function harp(m, t, vel = 0.4) {
    const f = NOTE(m), o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), og = ctx.createGain();
    o.type = "triangle"; o.frequency.value = f; o2.type = "sine"; o2.frequency.value = f * 2; og.gain.value = 0.25;
    lp.type = "lowpass"; lp.frequency.value = Math.min(7000, f * 5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel * 0.2, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(lp); o2.connect(og); og.connect(lp); lp.connect(g); out(g, 0.7);
    o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2);
  }

  /* ---------- 곡: D장조, 캐논 코드 진행 ---------- */
  const BASS = [50, 45, 47, 42, 43, 50, 43, 45];                 // D A Bm F#m G D G A
  const TONES = [[62, 66, 69], [61, 64, 69], [62, 66, 71], [61, 66, 69], [62, 67, 71], [62, 66, 69], [62, 67, 71], [61, 64, 69]];
  const TOP = [78, 76, 74, 73, 71, 69, 71, 73];                    // 선율
  const ARP = [0, 1, 2, 3, 4, 5, 4, 3];

  function playStep(t) {
    const bpm = 54 + 46 * urg, eighth = 60 / bpm / 2;
    const bar = Math.floor(step / 8) % 8, s = step % 8;
    const tones = TONES[bar], arpNotes = [tones[0], tones[1], tones[2], tones[0] + 12, tones[1] + 12, tones[2] + 12];
    const barDur = eighth * 8;

    if (s === 0) {
      cello(BASS[bar], t, barDur * 0.95, 0.9);
      strings([tones[0], tones[1], tones[2]], t, barDur, 0.8);
      violin(TOP[bar], t, barDur * 0.5, 0.9);
    }
    if (s === 4 && urg > 0.3) violin(TOP[bar] - (bar % 2 ? 1 : 2), t, barDur * 0.45, 0.7);

    // 피아노 아르페지오: 느릴 땐 한 박 걸러, 빨라지면 매 박
    const dense = urg > 0.22;
    if (dense || s % 2 === 0) piano(arpNotes[ARP[s]], t, (s % 2 === 0 ? 0.62 : 0.4) + urg * 0.1, 1.5);
    if (urg > 0.68 && s % 2 === 1) harp(arpNotes[ARP[s]] + 12, t, 0.3);

    if (urg > 0.55 && (s === 0 || s === 4)) timpani(t, 0.35 + urg * 0.3);
    step++;
  }

  function scheduler() {
    if (!ctx) return;
    urg += (urgTarget - urg) * 0.12;
    if (nextT < ctx.currentTime - 0.5) nextT = ctx.currentTime + 0.1;
    while (nextT < ctx.currentTime + 0.3) {
      playStep(nextT);
      nextT += 60 / (54 + 46 * urg) / 2;
    }
  }

  /* ---------- 켜고 끄기 ---------- */
  function start() {
    if (on) return;
    if (!init()) return;
    on = true;
    clearTimeout(offTimer);
    if (ctx.state === "suspended") ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2.6);
    if (!timer) { nextT = ctx.currentTime + 0.15; step = 0; timer = setInterval(scheduler, 80); }
    document.body.classList.add("sound-on");
  }
  function stop() {
    if (!on) return;
    on = false;
    if (ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.7);
    }
    offTimer = setTimeout(() => { clearInterval(timer); timer = null; }, 900);
    document.body.classList.remove("sound-on");
  }
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
  });

  /* ---------- 화면 안의 작은 소리 (하프) ---------- */
  const PENTA = [74, 76, 78, 81, 83, 86];
  const when = () => ctx.currentTime + 0.005;
  const ui = {
    click: () => { if (on) harp(PENTA[[0, 2, 3][Math.floor(Math.random() * 3)]], when(), 0.32); },
    tick: (norm) => { if (on) harp(PENTA[clamp(Math.floor(norm * PENTA.length), 0, PENTA.length - 1)], when(), 0.22); },
    step: () => { if (on) { harp(78, when(), 0.3); harp(83, when() + 0.09, 0.26); } },
    open: () => { if (on) [69, 74, 78].forEach((m, i) => harp(m, when() + i * 0.07, 0.3)); },
    send: () => { if (on) [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => harp(m, when() + i * 0.06, 0.3)); },
    chime: () => {
      if (!on) return;
      const t = when();
      [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => harp(m, t + i * 0.07, 0.34));
      strings([50, 57, 62, 66, 69], t, 2.4, 0.9);
    },
  };

  PA.audio = {
    isOn: () => on,
    start, stop,
    toggle: () => (on ? stop() : start()),
    setUrgency: (u) => { urgTarget = clamp(u, 0, 0.92); },
    ui,
  };
})();
