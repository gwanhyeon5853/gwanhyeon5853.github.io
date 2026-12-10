/* GA. — 인트로용 클럽(하우스) 비트. 오디오 파일 없이 Web Audio API 로 그 자리에서 합성한 오리지널 곡.
   126 BPM · F 단조 — 4박 킥 + 사이드체인으로 출렁이는 베이스 · 클랩 · 하이햇 · 슈퍼소 코드 스탭 · 16분 아르페지오.
   빌드업(라이저 + 스네어 롤) → 드롭(임팩트) → 그루브 → 끝날 때 필터가 닫히며 사라짐.
   밖으로 내보내는 것: window.GaClub = { prime, start, stop, beats, playing, BPM }
   자동 재생 규칙: 브라우저가 막으면 prime() 이 false — 그때는 클릭/탭 안에서 start() 를 부르면 바로 드롭부터 시작. */
(function (W) {
  'use strict';
  if (W.GaClub) return;
  var AC = W.AudioContext || W.webkitAudioContext;
  var BPM = 126, B = 60 / BPM, S16 = B / 4, BUILD_BEATS = 2;
  // 2박마다 바뀌는 코드: Fm9 · Dbmaj7 · Eb(add9) · Cm7 — n: 스탭 음(MIDI), b: 베이스 음
  var CH = [
    { b: 41, n: [56, 60, 63, 67] },
    { b: 37, n: [53, 56, 60, 61] },
    { b: 39, n: [55, 58, 63, 65] },
    { b: 36, n: [55, 58, 60, 63] }
  ];
  var ARP = [0, 1, 2, 3, 2, 1, 3, 2];
  var STAB = { 0: 1, 3: 0.8, 6: 0.9 };          // 2박(8칸) 안에서 스탭이 들어가는 16분 자리
  var LEVEL = 0.8;

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- 소리 길: 드럼 → bus / 베이스·코드·아르페지오 → duck(킥마다 출렁) → bus → 필터 → 압축 → 리미터 → out ---------- */
  function graph(c) {
    var G = { c: c }, R = rng(126), P = !!c.createStereoPanner;
    function gain(v, to) { var g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function filt(type, f, q, to) { var x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; if (to) x.connect(to); return x; }
    G.gain = gain; G.filt = filt;
    G.pan = function (v, to) { var x; if (P) { x = c.createStereoPanner(); x.pan.value = v; } else x = c.createGain(); x.connect(to); return x; };

    G.out = gain(LEVEL, c.destination);
    var lim = c.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.06;
    lim.connect(G.out);
    var cp = c.createDynamicsCompressor();
    cp.threshold.value = -18; cp.knee.value = 8; cp.ratio.value = 4; cp.attack.value = 0.004; cp.release.value = 0.14;
    cp.connect(lim);
    G.lp = filt('lowpass', 19000, 0.7, cp);
    G.bus = gain(1, G.lp);
    G.duck = gain(1, G.bus);

    // 잔향 · 점 8분 딜레이
    var len = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = ir.getChannelData(ch), lp = 0;
      for (var i = 0; i < len; i++) { var x = i / len; lp += (0.6 - 0.45 * x) * ((R() * 2 - 1) - lp); d[i] = lp * Math.pow(1 - x, 3); }
    }
    var cv = c.createConvolver(); cv.buffer = ir; cv.connect(gain(0.5, G.bus));
    G.verb = filt('highpass', 250, 0.6, cv);
    var dl = c.createDelay(1); dl.delayTime.value = B * 0.75;
    var dlf = filt('lowpass', 3000, 0.4); dl.connect(dlf); dlf.connect(gain(0.32, dl)); dlf.connect(gain(0.5, G.duck));
    G.dly = gain(1, dl);

    // 흰 소음(1초) · 킥을 단단하게 하는 살짝 찌그러뜨리기
    var nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0);
    for (i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1;
    G.noise = nb;
    var ws = c.createWaveShaper(), cu = new Float32Array(1024);
    for (i = 0; i < 1024; i++) { var v = i / 511.5 - 1; cu[i] = Math.tanh(v * 2.4) / Math.tanh(2.4); }
    ws.curve = cu; ws.connect(gain(0.95, G.bus)); G.kickIn = ws;
    return G;
  }

  function src(G, t, dur, rate) {
    var s = G.c.createBufferSource(); s.buffer = G.noise; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    return s;
  }
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }

  /* ---------- 악기 ---------- */
  function kick(G, t, v) {
    var c = G.c, o = c.createOscillator(), g = G.gain(0, G.kickIn);
    o.type = 'sine';
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(54, t + 0.08); o.frequency.exponentialRampToValueAtTime(43, t + 0.4);
    env(g, t, 0.002, v, 0.44);
    o.connect(g); o.start(t); o.stop(t + 0.5);
    var hg = G.gain(0, G.bus), hp = G.filt('highpass', 2800, 0.7, hg), n = src(G, t, 0.03);
    n.connect(hp);
    env(hg, t, 0.001, v * 0.22, 0.018);
    // 사이드체인: 킥이 칠 때마다 베이스 · 코드가 숨을 죽였다 돌아온다
    var dg = G.duck.gain;
    dg.setValueAtTime(1, t); dg.linearRampToValueAtTime(0.22, t + 0.012); dg.linearRampToValueAtTime(1, t + B * 0.62);
  }
  function clap(G, t, v) {
    var g = G.gain(0, G.bus), bp = G.filt('bandpass', 1350, 1.1, g), s = G.pan(0.04, G.verb); g.connect(s);
    var n = src(G, t, 0.3); n.connect(bp);
    g.gain.setValueAtTime(0.0001, t);
    for (var k = 0; k < 3; k++) {
      var tk = t + k * 0.011;
      g.gain.setValueAtTime(v, tk); g.gain.exponentialRampToValueAtTime(v * 0.12, tk + 0.009);
    }
    g.gain.setValueAtTime(v * 0.85, t + 0.034); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  }
  function hat(G, t, open, v, pan) {
    var g = G.gain(0, G.pan(pan || 0, G.bus)), hp = G.filt('highpass', open ? 7200 : 8500, 0.8, g);
    var n = src(G, t, open ? 0.2 : 0.06, 1); n.connect(hp);
    env(g, t, 0.001, v, open ? 0.15 : 0.035);
  }
  function bass(G, t, m, len, v) {
    var c = G.c, f = G.filt('lowpass', 2200, 7), g = G.gain(0, G.duck); f.connect(g);
    f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(240, t + 0.16);
    [-7, 7].forEach(function (dt) { var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt; o.connect(f); o.start(t); o.stop(t + len + 0.08); });
    var sub = c.createOscillator(), sg = G.gain(0, G.duck); sub.type = 'sine'; sub.frequency.value = mtof(m - 12); sub.connect(sg); sub.start(t); sub.stop(t + len + 0.08);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.setValueAtTime(v, t + len); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.06);
    sg.gain.setValueAtTime(0.0001, t); sg.gain.linearRampToValueAtTime(v * 1.1, t + 0.006); sg.gain.setValueAtTime(v * 1.1, t + len); sg.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.06);
  }
  function stab(G, t, notes, v, cut) {
    var c = G.c, f = G.filt('lowpass', cut, 1.4), g = G.gain(0, G.duck); f.connect(g);
    g.connect(G.gain(0.32, G.verb)); g.connect(G.gain(0.16, G.dly));
    f.frequency.setValueAtTime(cut * 1.9, t); f.frequency.exponentialRampToValueAtTime(cut, t + 0.12);
    notes.forEach(function (m, i) {
      var p = G.pan((i / (notes.length - 1) - 0.5) * 0.7, f);
      [-13, 0, 13].forEach(function (dt) { var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt + (i - 1.5) * 2; o.connect(p); o.start(t); o.stop(t + 0.32); });
    });
    env(g, t, 0.004, v, 0.24);
  }
  function arp(G, t, m, v, pan) {
    var c = G.c, o = c.createOscillator(), f = G.filt('lowpass', 3200, 2), g = G.gain(0, G.pan(pan, G.duck));
    o.type = 'square'; o.frequency.value = mtof(m); o.connect(f); f.connect(g); g.connect(G.gain(0.5, G.dly));
    o.start(t); o.stop(t + 0.14);
    env(g, t, 0.003, v, 0.1);
  }
  function impact(G, t) {
    var c = G.c, g = G.gain(0, G.bus), n = src(G, t, 1.8); n.connect(G.filt('highpass', 3200, 0.5, g)); g.connect(G.gain(0.6, G.verb));
    env(g, t, 0.002, 0.24, 1.6);
    var o = c.createOscillator(), og = G.gain(0, G.bus); o.type = 'sine';
    o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.7); o.connect(og); o.start(t); o.stop(t + 1.1);
    env(og, t, 0.004, 0.85, 0.95);
  }
  function build(G, t0, t1) {
    var c = G.c, d = t1 - t0;
    // 노이즈 라이저
    var g = G.gain(0, G.bus), bp = G.filt('bandpass', 400, 1.6, g), n = src(G, t0, d); n.connect(bp); g.connect(G.gain(0.4, G.verb));
    bp.frequency.setValueAtTime(400, t0); bp.frequency.exponentialRampToValueAtTime(7500, t1);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.28, t1 - 0.02); g.gain.linearRampToValueAtTime(0.0001, t1);
    // 올라가는 음 + 막혀 있다 열리는 코드
    var o = c.createOscillator(), og = G.gain(0, G.bus); o.type = 'triangle';
    o.frequency.setValueAtTime(mtof(53), t0); o.frequency.exponentialRampToValueAtTime(mtof(77), t1); o.connect(og); o.start(t0); o.stop(t1);
    og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.07, t1 - 0.02); og.gain.linearRampToValueAtTime(0.0001, t1);
    var pf = G.filt('lowpass', 300, 3), pg = G.gain(0, G.bus); pf.connect(pg);
    pf.frequency.setValueAtTime(300, t0); pf.frequency.exponentialRampToValueAtTime(5000, t1);
    CH[0].n.forEach(function (m) { [-10, 10].forEach(function (dt) { var s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.value = mtof(m); s.detune.value = dt; s.connect(pf); s.start(t0); s.stop(t1); }); });
    pg.gain.setValueAtTime(0.0001, t0); pg.gain.exponentialRampToValueAtTime(0.11, t1 - 0.03); pg.gain.linearRampToValueAtTime(0.0001, t1);
    // 스네어 롤: 8분 → 16분 → 32분, 점점 크고 높게
    var t = t0, k = 0;
    while (t < t1 - 0.01) {
      var q = (t - t0) / d, step = q < 0.5 ? B / 2 : q < 0.8 ? S16 : S16 / 2;
      var sg = G.gain(0, G.bus), sb = G.filt('bandpass', 1500 + 2200 * q, 1, sg), sn = src(G, t, 0.1); sn.connect(sb);
      env(sg, t, 0.001, 0.08 + 0.34 * q * q, 0.07);
      t += step; k++;
    }
  }

  /* ---------- 박자 순서(16분 단위). n = 0 이 드롭 ---------- */
  function step(G, n, t) {
    var i = n % 16, ch = CH[(n >> 3) % 4], q = n % 8;
    if (n === 0) impact(G, t);
    if (i % 4 === 0) kick(G, t, 1);
    if (i === 4 || i === 12) clap(G, t, 0.62);
    if (i % 4 === 2) hat(G, t, true, 0.3, 0.15); else hat(G, t, false, i % 2 ? 0.17 : 0.09, -0.15);
    if (i % 4 === 2) bass(G, t, ch.b, S16 * 1.05, 0.34);
    if (i % 4 === 3) bass(G, t, ch.b + 12, S16 * 0.7, 0.2);
    if (STAB[q] != null) stab(G, t, ch.n, 0.085 * STAB[q], 2900);
    arp(G, t, ch.n[ARP[n % 8]] + 12, n % 2 ? 0.035 : 0.05, n % 2 ? 0.35 : -0.35);
  }

  /* ---------- 재생 ---------- */
  var ctx = null, G = null, playing = false, dropAt = 0, nextN = 0, endT = Infinity, timer = 0;
  function create() {
    if (ctx) return true;
    if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return false; } }
    try { if (W.navigator.audioSession) W.navigator.audioSession.type = 'playback'; } catch (e) { /* 무시 */ }
    return true;
  }
  function sched() {
    if (!playing || !ctx) return;
    var ahead = ctx.currentTime + 0.18;
    while (true) {
      var t = dropAt + nextN * S16;
      if (t > ahead || t >= endT) break;
      try { step(G, nextN, t); } catch (e) { /* 한 칸 건너뜀 */ }
      nextN++;
    }
  }
  function prime() {
    return new Promise(function (resolve) {
      if (!create()) return resolve(false);
      if (ctx.state === 'running') return resolve(true);
      var done = false, fin = function () { if (!done) { done = true; resolve(ctx.state === 'running'); } };
      try { var p = ctx.resume(); if (p && p.then) p.then(fin, fin); } catch (e) { /* 막힘 */ }
      setTimeout(fin, 260);
    });
  }
  function start(opt) {
    opt = opt || {};
    if (!create()) return false;
    try { ctx.resume(); } catch (e) { /* 무시 */ }
    if (playing) return true;
    G = graph(ctx);
    var t0 = ctx.currentTime + 0.06;
    if (opt.build) { build(G, t0, t0 + BUILD_BEATS * B); dropAt = t0 + BUILD_BEATS * B; } else dropAt = t0;
    nextN = 0; endT = Infinity; playing = true;
    clearInterval(timer); timer = setInterval(sched, 25); sched();
    return true;
  }
  function stop(sec) {
    if (!playing || !ctx) return;
    sec = sec || 1;
    var t = ctx.currentTime, c = ctx, g = G;
    endT = t + 0.05;
    try {
      g.lp.frequency.cancelScheduledValues(t); g.lp.frequency.setValueAtTime(g.lp.frequency.value, t); g.lp.frequency.exponentialRampToValueAtTime(220, t + sec * 0.85);
      g.out.gain.cancelScheduledValues(t); g.out.gain.setValueAtTime(g.out.gain.value, t); g.out.gain.linearRampToValueAtTime(0.0001, t + sec);
    } catch (e) { /* 무시 */ }
    playing = false; clearInterval(timer); timer = 0;
    setTimeout(function () { try { c.close(); } catch (e) { /* 무시 */ } if (ctx === c) { ctx = null; G = null; } }, sec * 1000 + 300);
  }
  function beats() {
    if (!playing || !ctx || ctx.state !== 'running') return null;
    var lat = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    return (ctx.currentTime - lat - dropAt) / B;
  }

  /* 시험용: 오프라인 렌더로 크기 · 깨짐 확인 */
  function render(sec) {
    var O = W.OfflineAudioContext || W.webkitOfflineAudioContext, sr = 44100;
    var c = new O(2, Math.ceil(sec * sr), sr), g = graph(c), t0 = 0.05, drop = t0 + BUILD_BEATS * B;
    build(g, t0, drop);
    for (var n = 0; drop + n * S16 < sec - 0.3; n++) step(g, n, drop + n * S16);
    return c.startRendering().then(function (buf) {
      W.GaClub._dev.lastBuf = buf; W.GaClub._dev.drop = drop;
      var L = buf.getChannelData(0), Rr = buf.getChannelData(1), pk = 0, clip = 0, nan = 0, ss = 0, cnt = 0, s2 = 0, c2 = 0;
      for (var i = 0; i < buf.length; i++) {
        var x = L[i], y = Rr[i];
        if (x !== x || y !== y) { nan++; continue; }
        var m = Math.max(Math.abs(x), Math.abs(y)); if (m > pk) pk = m; if (m >= 1) clip++;
        if (i > drop * sr) { ss += x * x + y * y; cnt += 2; } else { s2 += x * x + y * y; c2 += 2; }
      }
      return { dropRmsDb: +(10 * Math.log10(ss / cnt)).toFixed(1), buildRmsDb: +(10 * Math.log10(s2 / c2)).toFixed(1), peakDb: +(20 * Math.log10(pk)).toFixed(1), clip: clip, nan: nan };
    });
  }

  W.GaClub = {
    BPM: BPM,
    prime: prime,
    start: start,
    stop: stop,
    beats: beats,
    playing: function () { return playing; },
    _dev: { render: render }
  };
})(window);
