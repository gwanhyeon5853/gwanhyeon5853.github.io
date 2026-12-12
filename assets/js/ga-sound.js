/* GA. — 배경음 엔진. 오디오 파일 없이 Web Audio API 로 그 자리에서 합성한다.
   분위기: 차분하고 평온한 라운지 앰비언트 — 따뜻한 패드 · 부드러운 일렉트릭 피아노 · 낮은 베이스 · 멀리서 들리는 파도.
   D 메이저(maj9 · m11 · maj7#11 · sus2) 8코드 진행, 66 BPM, 코드 하나 ≈ 7.3초. 멜로디는 매번 새로 즉흥 연주된다.
   밖으로 내보내는 것: window.GaSound = { isOn, setOn, toggle, hold, ui, onChange, bands }
   자동 재생 규칙: AudioContext 는 사용자 제스처 안에서만 만든다. 기본은 꺼짐, 켜 둔 상태는 localStorage 'ga-sound' 에 기억. */
(function (W, D) {
  'use strict';
  if (W.GaSound) return;

  var AC = W.AudioContext || W.webkitAudioContext;
  var NAV = W.navigator || {};
  var KEY = 'ga-sound';
  var BPM = 66, BEAT = 60 / BPM, EIGHTH = BEAT / 2, CHORD_STEPS = 16;
  var LOOK = 0.25, TICK_MS = 40;

  /* 코드 진행 — bass: 베이스 음, pad: 패드 음(MIDI) */
  var PROG = [
    { bass: 38, pad: [50, 57, 61, 64, 66] },   // Dmaj9
    { bass: 35, pad: [50, 54, 57, 62, 64] },   // Bm11
    { bass: 31, pad: [50, 55, 59, 66, 73] },   // Gmaj7(#11)
    { bass: 33, pad: [52, 57, 59, 64, 69] },   // Asus2
    { bass: 38, pad: [50, 57, 61, 66, 69] },   // Dmaj7
    { bass: 40, pad: [52, 55, 59, 62, 66] },   // Em9
    { bass: 31, pad: [50, 54, 59, 62, 69] },   // Gmaj9
    { bass: 33, pad: [49, 52, 57, 59, 64] }    // A(add9)
  ];
  /* 막대 눈금: 칸별 기준값 · 폭(오프라인 렌더로 잰 이 음악의 보통 스펙트럼) */
  var BB = [0.71, 0.57, 0.43, 0.21, 0.0, 0.0], BS = [0.4, 0.4, 0.4, 0.4, 0.3, 0.06];
  /* 슬라이드(섹션)마다 고유한 음 — 아래로 내려갈수록 D 메이저 펜타토닉을 한 계단씩 올라간다
     0 첫 화면 D5 · 1 소개 E5 · 2 학력 F#5 · 3 성과 A5 · 4 수상 B5 · 5 취미 D6 · 6 연락(마무리 아르페지오) */
  var SEC = [74, 76, 78, 81, 83, 86, 88];
  var PENTA = [69, 71, 74, 76, 78, 81, 83, 86, 88, 90];
  var SCALE = [66, 69, 71, 74, 76, 78, 81, 83, 86];   // D 메이저 펜타토닉 F#4 — D6

  function noop() {}
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function msNow() { return W.performance && W.performance.now ? W.performance.now() : Date.now(); }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function loadOn() { try { return W.localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function saveOn(v) { try { W.localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* 저장 못 해도 소리는 바뀐다 */ } }

  /* ---------- 재료: 잔향 임펄스 · 핑크 노이즈 ---------- */
  function impulse(c, sec, R) {
    var sr = c.sampleRate, len = Math.floor(sr * sec), b = c.createBuffer(2, len, sr), fade = sr * 0.02;
    for (var ch = 0; ch < 2; ch++) {
      var d = b.getChannelData(ch), lp = 0;
      for (var i = 0; i < len; i++) {
        var x = i / len, env = Math.pow(1 - x, 3.4) * (i < fade ? i / fade : 1);
        lp += (0.55 - 0.45 * x) * ((R() * 2 - 1) - lp);     // 꼬리로 갈수록 어둡게
        d[i] = lp * env;
      }
    }
    return b;
  }
  function pink(c, sec, R) {
    var sr = c.sampleRate, len = Math.floor(sr * sec), b = c.createBuffer(2, len, sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = b.getChannelData(ch), b0 = 0, b1 = 0, b2 = 0, X = Math.floor(sr * 0.1);
      for (var i = 0; i < len; i++) {
        var w = R() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
      }
      for (i = 0; i < X; i++) { var k = i / X; d[i] = d[i] * k + d[len - X + i] * (1 - k); }   // 고리 이음매
    }
    return b;
  }

  /* ---------- 소리 길 ----------
     패드·키·베이스·파도 → music(켜기/끄기 페이드) → 분석기 → out → vis(탭 숨김) → 압축기 → 스피커
     효과음 → ui → vis */
  function build(c, R) {
    var G = { c: c, live: [] }, P = !!c.createStereoPanner;
    function gain(v, to) { var g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function filt(type, f, q, to) { var x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; if (to) x.connect(to); return x; }
    G.gain = gain; G.filt = filt;
    G.pan = function (v, to) { var x; if (P) { x = c.createStereoPanner(); x.pan.value = v; } else x = c.createGain(); x.connect(to); return x; };

    var cp = c.createDynamicsCompressor();
    cp.threshold.value = -20; cp.knee.value = 12; cp.ratio.value = 3; cp.attack.value = 0.01; cp.release.value = 0.3;
    cp.connect(c.destination);
    G.vis = gain(1, cp);
    G.out = gain(0.3, G.vis);
    G.ui = gain(1, G.vis);

    var an = c.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.8; an.minDecibels = -90; an.maxDecibels = -30;
    an.connect(G.out); G.an = an;
    G.music = gain(0, an);

    // 잔향(넓은 홀)
    var cv = c.createConvolver(); cv.buffer = impulse(c, 5.5, R);
    cv.connect(gain(0.6, G.music));
    G.verbIn = filt('highpass', 180, 0.5, cv);

    // 점 8분 딜레이(어둡게)
    var dl = c.createDelay(2); dl.delayTime.value = EIGHTH * 1.5;
    var dlp = filt('lowpass', 2200, 0.3);
    dl.connect(dlp); dlp.connect(gain(0.3, dl)); dlp.connect(gain(0.45, G.music)); dlp.connect(gain(0.35, G.verbIn));
    G.dlyIn = gain(1, dl);

    // 패드 버스 — 아주 느린 필터 흔들림으로 숨 쉬듯
    G.padF = filt('lowpass', 950, 0.4);
    G.padF.connect(gain(1, G.music)); G.padF.connect(gain(0.8, G.verbIn));
    var lfo = c.createOscillator(); lfo.frequency.value = 0.045; lfo.connect(gain(380, G.padF.frequency)); lfo.start();

    // 일렉트릭 피아노 버스
    G.keys = gain(1, G.music);
    G.keys.connect(gain(0.55, G.verbIn)); G.keys.connect(gain(0.22, G.dlyIn));

    // 베이스 버스
    G.bass = filt('lowpass', 320, 0.5, G.music);

    // 멀리서 들리는 파도(핑크 노이즈 + 느린 숨결)
    var ns = c.createBufferSource(); ns.buffer = pink(c, 8, R); ns.loop = true;
    var wg = gain(0.014), wbp = filt('bandpass', 650, 0.6);
    ns.connect(wbp); wbp.connect(wg); wg.connect(G.music); wg.connect(gain(0.5, G.verbIn));
    var lfo2 = c.createOscillator(); lfo2.frequency.value = 0.075; lfo2.connect(gain(0.011, wg.gain)); lfo2.start();
    ns.start();
    return G;
  }

  function track(G, src, nodes) {
    G.live.push(src);
    src.onended = function () {
      var i = G.live.indexOf(src); if (i >= 0) G.live.splice(i, 1);
      for (var k = 0; k < nodes.length; k++) { try { nodes[k].disconnect(); } catch (e) { /* 무시 */ } }
    };
  }

  /* ---------- 악기 ---------- */
  function padVoice(G, t, dur, m, lvl, pv) {
    var c = G.c, f = mtof(m), g = c.createGain(), a = c.createOscillator(), b = c.createOscillator(), gb = G.gain(0.32);
    a.type = 'triangle'; a.frequency.value = f; a.detune.value = -4;
    b.type = 'sawtooth'; b.frequency.value = f; b.detune.value = 6;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(lvl, t + 2.8);
    g.gain.setValueAtTime(lvl, t + dur);
    g.gain.setTargetAtTime(0, t + dur, 1.4);
    var p = G.pan(pv, G.padF);
    a.connect(g); b.connect(gb); gb.connect(g); g.connect(p);
    var end = t + dur + 7;
    a.start(t); b.start(t); a.stop(end); b.stop(end);
    track(G, b, [a, b, g, gb, p]);
  }
  function bassVoice(G, t, dur, m) {
    var c = G.c, f = mtof(m), g = c.createGain(), a = c.createOscillator(), b = c.createOscillator(), gb = G.gain(0.15);
    a.type = 'sine'; a.frequency.value = f;
    b.type = 'sine'; b.frequency.value = f * 2;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.1, t + 1.2);
    g.gain.setValueAtTime(0.1, t + dur);
    g.gain.setTargetAtTime(0, t + dur, 0.9);
    a.connect(g); b.connect(gb); gb.connect(g); g.connect(G.bass);
    var end = t + dur + 5;
    a.start(t); b.start(t); a.stop(end); b.stop(end);
    track(G, a, [a, b, g, gb]);
  }
  /* 부드러운 일렉트릭 피아노: 사인 배음 3개, 높은 배음일수록 빨리 사라진다 */
  function keyNote(G, t, m, vel, pv) {
    var c = G.c, f = mtof(m), lp = G.filt('lowpass', 2600 - (m - 66) * 30, 0.3), p = G.pan(pv, G.keys);
    lp.connect(p);
    var parts = [[1, 1, 1.6], [2, 0.22, 0.45], [3.003, 0.05, 0.16]], nodes = [lp, p], last = null;
    for (var i = 0; i < parts.length; i++) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * parts[i][0];
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel * parts[i][1], t + 0.006);
      g.gain.setTargetAtTime(0, t + 0.006, parts[i][2]);
      o.connect(g); g.connect(lp);
      o.start(t); o.stop(t + 8);
      nodes.push(o, g); last = o;
    }
    track(G, last, nodes);
  }
  /* ---------- 효과음 악기 ----------
     tock: 나무 건반(마림바) 한 번 — 버튼. 기본음 + 나무 특유의 4배음 + 짧은 몸통 울림, 시작에 살짝 높았다 내려앉는 음정.
     bell: 유리 종(첼레스타) — 슬라이드 넘김 · 링크. 맑은 배음 + 살짝 어긋난 높은 배음이 반짝이고 길게 사라진다. */
  function partials(G, t, f, vel, parts, att, out, nodes) {
    var c = G.c, last = null;
    for (var i = 0; i < parts.length; i++) {
      var o = c.createOscillator(), g = c.createGain(), pt = parts[i];
      o.type = 'sine';
      if (pt[3]) { o.frequency.setValueAtTime(f * pt[0] * pt[3], t); o.frequency.exponentialRampToValueAtTime(f * pt[0], t + 0.02); }
      else o.frequency.value = f * pt[0];
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel * pt[1], t + att);
      g.gain.setTargetAtTime(0, t + att, pt[2]);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + att + pt[2] * 7 + 0.05);
      nodes.push(o, g);
      if (!last || pt[2] >= last.tau) last = { o: o, tau: pt[2] };
    }
    return last.o;
  }
  function tock(G, t, m, vel, pv) {
    var lp = G.filt('lowpass', 4200, 0.4), p = G.pan(pv || 0, G.ui), sd = G.gain(0.15, G.verbIn), nodes = [lp, p, sd];
    lp.connect(p); lp.connect(sd);
    var last = partials(G, t, mtof(m), vel, [[1, 1, 0.11, 1.012], [3.93, 0.3, 0.022], [0.5, 0.22, 0.06]], 0.003, lp, nodes);
    track(G, last, nodes);
  }
  function bell(G, t, m, vel, pv, tail) {
    tail = tail || 1.1;
    var lp = G.filt('lowpass', 5200 - (m - 74) * 60, 0.3), p = G.pan(pv || 0, G.ui), sd = G.gain(0.45, G.verbIn), sd2 = G.gain(0.12, G.dlyIn), nodes = [lp, p, sd, sd2];
    lp.connect(p); lp.connect(sd); lp.connect(sd2);
    var last = partials(G, t, mtof(m), vel, [[1, 1, tail], [2, 0.18, tail * 0.35], [4.07, 0.05, 0.12], [0.5, 0.12, tail * 0.5]], 0.004, lp, nodes);
    track(G, last, nodes);
  }

  /* ---------- 연주자: 8분음표마다 한 칸 ---------- */
  function Engine(G, R) {
    var next = 0, step = 0, last = 4, rest = 0, running = false, LOOP = PROG.length * CHORD_STEPS;
    function tick(t) {
      var s = step % LOOP;
      if (s % CHORD_STEPS === 0) {
        var ch = PROG[s / CHORD_STEPS], dur = CHORD_STEPS * EIGHTH;
        for (var i = 0; i < ch.pad.length; i++) padVoice(G, t, dur, ch.pad[i], i === 0 ? 0.024 : 0.02, (i % 2 ? 1 : -1) * (0.15 + R() * 0.3));
        bassVoice(G, t, dur, ch.bass);
      }
      if (step < 8) return;                     // 처음 4박은 패드만 — 천천히 들어온다
      if (rest > 0) { rest--; return; }
      var strong = step % 8 === 0, down = step % 2 === 0, p = strong ? 0.55 : down ? 0.36 : 0.12;
      if (R() >= p) return;
      var mv = Math.round((R() * 2 - 1) * 2.4);
      if (mv === 0 && R() < 0.6) mv = R() < 0.5 ? -1 : 1;
      last = clamp(last + mv, 0, SCALE.length - 1);
      if (last >= 7 && R() < 0.4) last -= 2;
      if (last <= 0 && R() < 0.4) last += 2;
      var vel = (strong ? 0.075 : down ? 0.06 : 0.045) * (0.8 + R() * 0.4), tt = t + R() * 0.015;
      keyNote(G, tt, SCALE[last], vel, (R() * 2 - 1) * 0.35);
      if (strong && R() < 0.35) keyNote(G, tt + 0.012, SCALE[Math.max(0, last - 2)], vel * 0.55, (R() * 2 - 1) * 0.35);
      if (R() < 0.1) rest = 3 + Math.floor(R() * 6);   // 가끔 숨 고르기
    }
    function fill(until) { while (next < until) { tick(next); next += EIGHTH; step++; } }
    return {
      start: function (t) { next = t; step = 0; running = true; },
      run: function (now) { if (!running) return; if (next < now - 0.1) next = now + 0.05; fill(now + LOOK); },
      fill: fill,
      stop: function () { running = false; }
    };
  }

  /* ---------- 켜기 · 끄기 ---------- */
  var on = loadOn(), ctx = null, G = null, E = null, playing = false, timer = 0, tOff = 0, tVis = 0;
  var subs = [], lastGest = -1e9, lastWake = -1e9, hoverAt = 0, fbuf = null, held = false;

  function fade(param, v, sec) {
    var t = ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else { param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); }
    param.setTargetAtTime(v, t, sec / 4);
  }
  function activeNow() {
    var ua = NAV.userActivation;
    if (ua && typeof ua.isActive === 'boolean') return ua.isActive;
    return msNow() - lastGest < 1000;
  }
  function create() {
    if (!AC) return false;
    var c;
    try { c = new AC({ latencyHint: 'playback' }); } catch (e) { try { c = new AC(); } catch (e2) { return false; } }
    try {
      G = build(c, Math.random);
      E = Engine(G, Math.random);
      var b = c.createBuffer(1, 1, c.sampleRate), s = c.createBufferSource();   // 옛 iOS 잠금 풀기
      s.buffer = b; s.connect(c.destination); s.start(0);
    } catch (e) {
      try { c.close(); } catch (x) { /* 무시 */ }
      G = E = null;
      return false;
    }
    ctx = c;
    return true;
  }
  function loop() { if (playing && ctx && ctx.state === 'running') { try { E.run(ctx.currentTime); } catch (e) { /* 다음 박에 다시 */ } } }
  function wake(force) {
    if (!on || D.hidden) return;
    if (!ctx && !((force || activeNow()) && create())) return;
    clearTimeout(tOff); clearTimeout(tVis);
    lastWake = msNow();
    if (ctx.state !== 'running') { try { var p = ctx.resume(); if (p && p.then) p.then(noop, noop); } catch (e) { /* 다음 제스처에 다시 */ } }
    fade(G.vis.gain, 1, 0.6);
    if (!playing) {
      playing = true;
      E.start(ctx.currentTime + 0.08);
      clearInterval(timer); timer = setInterval(loop, TICK_MS); loop();
    }
    fade(G.music.gain, held ? 0 : 1, 2.5);
  }
  function halt() {
    clearInterval(timer); timer = 0;
    if (!playing) return;
    playing = false; E.stop();
    var t = ctx.currentTime, l = G.live.slice();
    for (var i = 0; i < l.length; i++) { try { l[i].stop(t); } catch (e) { /* 이미 멈춤 */ } }
  }
  function sleep() {
    if (!ctx) return;
    clearTimeout(tOff);
    fade(G.music.gain, 0, 1.2);
    tOff = setTimeout(function () {
      if (on) return;
      halt();
      if (ctx.state === 'running') { try { ctx.suspend(); } catch (e) { /* 무시 */ } }
    }, 1600);
  }
  function gesture() {
    lastGest = msNow();
    if (on && (!playing || !ctx || ctx.state !== 'running')) wake();
  }
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach(function (ev) {
    try { W.addEventListener(ev, gesture, { capture: true, passive: true }); } catch (e) { W.addEventListener(ev, gesture, true); }
  });
  D.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    clearTimeout(tVis);
    if (D.hidden) {
      fade(G.vis.gain, 0, 0.4);
      tVis = setTimeout(function () { if (D.hidden && ctx.state === 'running') { try { ctx.suspend(); } catch (e) { /* 무시 */ } } }, 450);
    } else if (on) wake();
  });

  function emit() { var l = subs.slice(); for (var i = 0; i < l.length; i++) { try { l[i](on); } catch (e) { /* 무시 */ } } }
  function setOn(v) {
    v = !!v;
    if (v !== on) { on = v; saveOn(v); if (v) wake(); else sleep(); emit(); }
    else if (v) wake();
    return on;
  }

  /* 효과음 — ui(이름, {옵션})
     press {i}  버튼: 나무 톡. i 가 있으면 그 슬라이드의 음(메뉴 · 연락하기 · 맨 위로가 각자 다른 음)
     lang {l}   언어: KO D5 · EN F#5 · DE A5
     slide {i, dir}  슬라이드 넘김: 이웃 음에서 그 슬라이드 음으로 미끄러지는 유리 종(내려가면 아래에서, 올라가면 위에서)
     link       바깥 링크 · 상장 · 메일: 맑은 종 두 음
     open/close 학력 펼치기 · 접기
     soundOn/soundOff  소리 켜기(올라가는 아르페지오) · 끄기(내려가는 아르페지오)
     hover      카드 위: 아주 작은 나무 틱 */
  function uiReady() {
    if (!on || !ctx || !G || D.hidden) return false;
    return ctx.state === 'running' || (ctx.state === 'suspended' && msNow() - lastWake < 800);
  }
  function ui(name, o) {
    if (!uiReady()) return;
    o = o || {};
    var t = ctx.currentTime + 0.005, i, m;
    try {
      if (name === 'hover') {
        if (msNow() - hoverAt < 90) return; hoverAt = msNow();
        tock(G, t, 98, 0.006, 0);
      } else if (name === 'press') {
        m = o.i != null ? SEC[clamp(o.i, 0, SEC.length - 1)] : 81;
        tock(G, t, m, 0.05, 0);
      } else if (name === 'lang') {
        m = { ko: 74, en: 78, de: 81 }[o.l] || 74;
        tock(G, t, m, 0.05, { ko: -0.25, en: 0, de: 0.25 }[o.l] || 0);
        bell(G, t + 0.002, m + 12, 0.008, 0, 0.4);
      } else if (name === 'slide') {
        i = clamp(o.i | 0, 0, SEC.length - 1);
        if (i === SEC.length - 1) {                               // 마지막 슬라이드: 작은 마무리 아르페지오 D–F#–A–D
          [74, 78, 81, 86].forEach(function (n, k) { bell(G, t + k * 0.095, n, 0.03 - k * 0.003, -0.3 + k * 0.2, 1.3 + k * 0.2); });
        } else {
          m = SEC[i];
          var pi = PENTA.indexOf(m), grace = PENTA[clamp(pi + ((o.dir | 0) < 0 ? 1 : -1), 0, PENTA.length - 1)];
          bell(G, t, grace, 0.015, -0.2, 0.45);
          bell(G, t + 0.075, m, 0.032, 0.15, 1.4);
        }
      } else if (name === 'link') {
        bell(G, t, 83, 0.018, -0.15, 0.5);
        bell(G, t + 0.06, 90, 0.022, 0.15, 1.0);
      } else if (name === 'open') {
        tock(G, t, 78, 0.04, -0.1);
        bell(G, t + 0.07, 83, 0.02, 0.1, 0.8);
      } else if (name === 'close') {
        tock(G, t, 83, 0.035, 0.1);
        tock(G, t + 0.07, 78, 0.03, -0.1);
      } else if (name === 'soundOn') {
        [74, 81, 86].forEach(function (n, k) { bell(G, t + 0.15 + k * 0.11, n, 0.026, -0.2 + k * 0.2, 1.2); });
      } else if (name === 'soundOff') {
        [86, 81, 74].forEach(function (n, k) { bell(G, t + k * 0.09, n, 0.022, 0.2 - k * 0.2, 0.5); });
      }
    } catch (e) { /* 효과음은 없어도 된다 */ }
  }

  /* 막대 그래프용: 70Hz–5kHz 를 n 칸(로그 간격)으로 나눈 크기 0–1 */
  function bands(n) {
    n = Math.floor(+n); if (!(n > 0)) n = 6; n = Math.min(n, 64);
    var z = [], i;
    if (!on || !playing || !ctx || ctx.state !== 'running' || D.hidden) { for (i = 0; i < n; i++) z.push(0); return z; }
    if (!fbuf) fbuf = new Uint8Array(G.an.frequencyBinCount);
    return bandsOf(G.an, fbuf, ctx.sampleRate, n);
  }
  function bandsOf(an, fb, sr, n) {
    an.getByteFrequencyData(fb);
    var z = [], ny = sr / 2, N = fb.length, lo = Math.log(70), hi = Math.log(5000), fbuf = fb;
    for (var i = 0; i < n; i++) {
      var a = Math.floor(Math.exp(lo + (hi - lo) * i / n) / ny * N), b = Math.max(a + 1, Math.ceil(Math.exp(lo + (hi - lo) * (i + 1) / n) / ny * N)), s = 0;
      for (var k = a; k < b; k++) s += fbuf[k];
      var j = n > 1 ? Math.round(i / (n - 1) * 5) : 0;           // 칸마다 이 음악의 보통 크기를 빼서 움직임만 보이게
      z.push(clamp((s / (b - a) / 255 - BB[j]) / BS[j], 0, 1));
    }
    return z;
  }

  /* 시험용: 오프라인 렌더로 크기 · 깨짐을 숫자로 확인 */
  function render(sec, seed) {
    var O = W.OfflineAudioContext || W.webkitOfflineAudioContext;
    if (!O) return Promise.reject(new Error('OfflineAudioContext 없음'));
    var sr = 44100, c = new O(2, Math.ceil(sec * sr), sr), R = rng(seed == null ? 7 : seed);
    var g = build(c, R), e = Engine(g, R);
    g.music.gain.value = 1; e.start(0.05); e.fill(sec);
    return c.startRendering().then(function (buf) {
      W.GaSound._dev.lastBuf = buf;
      var L = buf.getChannelData(0), Rt = buf.getChannelData(1), pk = 0, clip = 0, nan = 0, ss = 0, cnt = 0, win = [], ws = 0, wc = 0, W2 = sr * 2;
      for (var i = 0; i < buf.length; i++) {
        var x = L[i], y = Rt[i];
        if (x !== x || y !== y) { nan++; continue; }
        var m = Math.max(Math.abs(x), Math.abs(y)); if (m > pk) pk = m; if (m >= 1) clip++;
        if (i > sr * 3) { ss += x * x + y * y; cnt += 2; }
        ws += x * x + y * y; wc += 2;
        if ((i + 1) % W2 === 0) { win.push(+(10 * Math.log10(ws / wc)).toFixed(1)); ws = 0; wc = 0; }
      }
      return { rmsDb: +(10 * Math.log10(ss / cnt)).toFixed(1), peakDb: +(20 * Math.log10(pk)).toFixed(1), clip: clip, nan: nan, win2sDb: win };
    });
  }

  W.GaSound = {
    isOn: function () { return on; },
    setOn: setOn,
    toggle: function () { return setOn(!on); },
    // 다른 소리가 나오는 동안 배경음을 잠시 무음으로 붙잡아 둔다(hold(true)) → 끝나면 hold(false) 로 천천히 들어옴(지금은 쓰는 곳 없음)
    hold: function (v, sec) {
      held = !!v;
      if (ctx && G && playing) fade(G.music.gain, held ? 0 : 1, sec || (held ? 0.3 : 3));
    },
    ui: ui,
    onChange: function (cb) {
      if (typeof cb !== 'function') return noop;
      subs.push(cb);
      return function () { var i = subs.indexOf(cb); if (i >= 0) subs.splice(i, 1); };
    },
    bands: bands,
    _dev: {
      render: render,
      start: function () { on = true; wake(true); },
      info: function () { return { on: on, playing: playing, ctx: ctx ? ctx.state : 'none', live: G ? G.live.length : 0 }; }
    }
  };
})(window, document);
