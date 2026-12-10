/* GA. — 첫 화면 그래픽
   1) GaFigure: 빛나는 파티클로 만든 남자(WebGL2) — 짧은 머리 · 선글라스 · 콧수염 · 금 귀걸이, 검정 수트 · 금시계.
      사람 스캔 파일 없이, 타원체 · 캡슐 · 도넛 · 회전체를 이어 붙인 몸의 표면에서 점을 뽑아 만든다(전부 이 파일 안에서 계산).
      자세 두 가지: 'dance' — 두 팔을 90도로 들고 손을 활짝 편 채 비트에 맞춰 위아래로 펌핑(인트로, 가슴까지)
                   'cross' — 팔짱 끼고 가만히 선 모습(페이지 맨 아래)
   2) GaDots: 글자를 LED 도트로 바꿔 아래에서 위로 떠오르게 그린다.
   3) 인트로(약 5초): 클럽 비트(assets/js/ga-club.js)에 맞춰 춤추는 남자 + "$tudy Hard and Party Harder." → 첫 화면으로. */
(function (W, D) {
  'use strict';

  var REDUCE = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DPR = Math.min(W.devicePixelRatio || 1, 2);
  var MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.hardwareConcurrency || 8) <= 4;
  var FONT = '"Bricolage Grotesque", "Pretendard Variable", system-ui, sans-serif';
  var BPM = (W.GaClub && W.GaClub.BPM) || 126;

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function now() { return performance.now(); }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul3(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len3(a) { return Math.sqrt(dot3(a, a)); }
  function norm3(a) { var l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function basis(n, up) {   // n 에 수직인 두 축(e2 는 up 쪽)
    var e2 = norm3(sub3(up, mul3(n, dot3(up, n)))), e1 = cross3(e2, n);
    return { e1: e1, e2: e2 };
  }

  /* =====================================================================
     몸 모델 — 단위 미터, y 위 · z 앞(보는 사람 쪽) · +x 화면 오른쪽(= 본인 왼쪽, 시계 찬 팔)
     재질: 0 피부 · 1 수트 · 2 셔츠 · 3 넥타이 · 4 금 · 5 시계판 · 6 선글라스 렌즈 · 7 머리카락 · 8 구두 · 9 라펠 · 10 흰 모자(지금은 안 씀) · 11 콧수염 · 12 머리카락 결(밝은 가닥)
     뼈대: 0 몸통 · 1 머리 · 2 위팔(+x) · 3 위팔(-x) · 4 아래팔(+x) · 5 아래팔(-x) · 6 다리(+x) · 7 다리(-x)
     ===================================================================== */
  var SK = 0, SU = 1, SH = 2, TI = 3, GO = 4, DI = 5, LE = 6, HA = 7, SO = 8, LA = 9, CA = 10, MU = 11, HS = 12;
  var SHX = 0.205, SHY = 1.41, ELX = 0.49, NECK = [0, 1.5, 0], HIP = [0, 0.95, 0];

  function ell(c, r, o) { var p = { t: 'e', c: c, r: r }; for (var k in o) p[k] = o[k]; return p; }
  function cap(a, b, ra, rb, o) { var p = { t: 'c', a: a, b: b, ra: ra, rb: rb }; for (var k in o) p[k] = o[k]; return p; }
  function tor(c, R, rr, n, o) { var p = { t: 't', c: c, R: R, rr: rr, n: norm3(n) }; p.f = basis(p.n, Math.abs(p.n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]); for (var k in o) p[k] = o[k]; return p; }
  function disc(c, r, n, up, o) { var p = { t: 'd', c: c, rad: r, n: norm3(n) }; p.f = basis(p.n, up); for (var k in o) p[k] = o[k]; return p; }
  // 회전체(재킷 몸통): 높이 y마다 가로 rx · 앞뒤 rz 반지름의 타원 단면 — prof = [[y, rx, rz], ...]
  function lathe(prof, o) { var p = { t: 'l', prof: prof }; for (var k in o) p[k] = o[k]; return p; }
  function latheAt(pr, y) {
    var P = pr.prof, i = 0;
    if (y <= P[0][0]) return [P[0][1], P[0][2], 0, 0];
    while (i < P.length - 2 && y > P[i + 1][0]) i++;
    var a = P[i], b = P[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), dy = b[0] - a[0];
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (b[1] - a[1]) / dy, (b[2] - a[2]) / dy];
  }
  // 시계판: 금 테 · 눈금 · 바늘, 나머지는 검은 다이얼
  function dial(c, f) {
    return function (p) {
      var q = sub3(p, c), qx = dot3(q, f.e1), qy = dot3(q, f.e2), rr = Math.hypot(qx, qy), a = Math.atan2(qy, qx);
      if (rr > 0.0155 || rr < 0.0022) return GO;
      if (Math.abs(qx) < 0.0017 && qy > 0 && qy < 0.0095) return GO;
      if (Math.abs(qy) < 0.0015 && qx > 0 && qx < 0.0125) return GO;
      if (rr > 0.0118 && Math.abs(((a / (Math.PI / 6)) % 1 + 1) % 1 - 0.5) > 0.42) return GO;
      return DI;
    };
  }

  function buildModel(pose) {
    var P = [], dance = pose === 'dance';
    function add(pr) { P.push(pr); return pr; }

    /* ---------- 재킷 앞면: 원버튼 V · 넥타이 · 피크 라펠 · 행커치프 ---------- */
    function jacket(p) {
      if (p[2] > 0.02) {
        var y = p[1], ax = Math.abs(p[0]);
        if (y > 1.055 && y < 1.478) {
          var vw = (y - 1.055) * 0.19;
          var tw = y > 1.428 ? 0.02 : 0.012 + (1.428 - y) * 0.028;
          if (ax < Math.min(tw, vw) && y < 1.472) return TI;
          if (ax < vw) return SH;
          var lw = 0.022 + 0.032 * smooth(1.2, 1.36, y) * (1 - smooth(1.365, 1.385, y));
          if (ax < vw + lw) return LA;
        }
        if (p[0] > 0.088 && p[0] < 0.146 && y > 1.268 && y < 1.292 + 0.011 * Math.abs(Math.sin((p[0] - 0.088) * 108)) && p[2] > 0.06) return SH;
      }
      return SU;
    }
    var bodyCut = dance ? function (p) { return p[1] < 0.93; } : null;
    var torso = { mat: jacket, bone: 0, w: 1, dens: 0.85, cut: bodyCut };
    add(lathe([[0.79, 0.166, 0.104], [0.86, 0.162, 0.102], [0.98, 0.15, 0.097], [1.1, 0.162, 0.104], [1.24, 0.185, 0.11],
      [1.34, 0.196, 0.107], [1.415, 0.192, 0.093], [1.455, 0.145, 0.074], [1.485, 0.06, 0.05]], torso));
    // 각진 어깨(패드)
    add(cap([-0.188, 1.416, -0.01], [0.188, 1.416, -0.01], 0.066, 0.066, {
      mat: jacket, dens: 0.85,
      bone: function (p) { return p[0] > 0 ? 2 : 3; },
      w: function (p) { return dance ? 0.25 * smooth(0.11, 0.2, Math.abs(p[0])) : 0; }
    }));
    if (!dance) add(ell([0, 1.05, 0.1], [0.0088, 0.0088, 0.005], { mat: GO, bone: 0, w: 1, dens: 4, overlay: true }));
    if (!dance) add(ell([0, 0.85, 0], [0.158, 0.08, 0.097], { mat: SU, bone: 0, w: 1, dens: 0.85 }));

    /* ---------- 목 · 셔츠 깃 ---------- */
    add(cap([0, 1.445, -0.012], [0, 1.585, 0], 0.055, 0.051, {
      mat: function (p) { return p[1] < 1.503 ? SH : SK; }, bone: 1, dens: 1.15,
      w: function (p) { return smooth(1.48, 1.56, p[1]); }
    }));
    add(tor([0, 1.49, -0.008], 0.058, 0.012, [0, 1, 0], {
      mat: SH, bone: 0, w: 1, dens: 1.4,
      cut: function (p) { return p[2] > 0.03 && Math.abs(p[0]) < 0.014; }
    }));

    /* ---------- 머리(짧은 머리 · 선글라스 · 콧수염 · 금 귀걸이) — 몸에 비해 살짝 작게(8등신 느낌) ---------- */
    var hk = 0.95, HB = 1.56;
    function hp(x, y, z) { return [x * hk, HB + (y - HB) * hk, z * hk]; }
    function hr(a, b, c) { return [a * hk, b * hk, c * hk]; }
    function hy(y) { return HB + (y - HB) * hk; }
    var head = { mat: SK, bone: 1, w: 1, dens: 1.15 };
    add(ell(hp(0, 1.682, -0.012), hr(0.081, 0.098, 0.094), head));
    add(ell(hp(0, 1.625, 0.028), hr(0.066, 0.083, 0.07), head));
    add(ell(hp(0, 1.6, 0.012), hr(0.068, 0.05, 0.072), head));
    add(ell(hp(0, 1.577, 0.047), hr(0.038, 0.027, 0.032), head));
    add(ell(hp(0, 1.63, 0.096), hr(0.012, 0.027, 0.02), head));
    add(ell(hp(0, 1.608, 0.104), hr(0.015, 0.011, 0.013), head));
    add(ell(hp(0, 1.583, 0.086), hr(0.02, 0.0062, 0.01), head));
    [1, -1].forEach(function (s) {
      add(ell(hp(s * 0.04, 1.613, 0.064), hr(0.027, 0.023, 0.024), head));
      add(ell(hp(s * 0.083, 1.634, -0.008), hr(0.01, 0.025, 0.018), head));
      add(ell(hp(s * 0.087, 1.607, 0.001), hr(0.005, 0.005, 0.005), { mat: GO, bone: 1, w: 1, dens: 7, overlay: true }));
      add(cap(hp(s * 0.003, 1.595, 0.096), hp(s * 0.034, 1.583, 0.081), 0.0078 * hk, 0.0052 * hk, { mat: MU, bone: 1, w: 1, dens: 2.4 }));
      add(ell(hp(s * 0.034, 1.652, 0.088), hr(0.026, 0.02, 0.009), { mat: LE, bone: 1, w: 1, dens: 2.6 }));
      add(tor(hp(s * 0.034, 1.652, 0.094), 0.0255 * hk, 0.0026 * hk, [0, 0, 1], { mat: GO, bone: 1, w: 1, dens: 3, overlay: true }));
      add(cap(hp(s * 0.059, 1.657, 0.083), hp(s * 0.083, 1.655, 0.004), 0.0026 * hk, 0.0024 * hk, { mat: GO, bone: 1, w: 1, dens: 3, overlay: true }));
    });
    add(cap(hp(-0.011, 1.657, 0.099), hp(0.011, 1.657, 0.099), 0.0028 * hk, 0.0028 * hk, { mat: GO, bone: 1, w: 1, dens: 3, overlay: true }));
    // 짧은 머리(사진처럼): 위는 살짝 볼륨 · 옆과 뒤는 짧게 · 앞머리가 이마를 반쯤 덮는다. 머리카락은 어두운 색 + 결마다 반짝임
    function hairCut(p) {
      var y = HB + (p[1] - HB) / hk, fz = (p[2] / hk + 0.012) / 0.1;
      var hl = 1.61 + 0.055 * smooth(-0.8, -0.15, fz);   // 뒤(목덜미) → 옆(귀 위)
      hl += (1.69 - hl) * smooth(0.4, 0.62, fz);          // 앞: 이마 중간까지
      return y < hl;
    }
    var hair = { mat: HA, bone: 1, w: 1, dens: 1.5, fuzz: 0.0035 };
    var fringeCut = function (p) { return p[1] < hy(1.684); };
    var scalp = add(ell(hp(0, 1.692, -0.012), hr(0.0885, 0.097, 0.1), Object.assign({ cut: hairCut }, hair)));
    var fringe = add(ell(hp(0, 1.712, 0.052), hr(0.072, 0.034, 0.042), Object.assign({ cut: fringeCut }, hair)));
    // 머리카락 결: 정수리에서 바깥쪽으로 빗어 내린 짧은 가닥(밝은 점 줄) 수백 개를 어두운 바탕 위에 얹는다
    var RH = rng(1717), crown = hp(0, 1.795, -0.035), strand = { mat: HS, bone: 1, w: 1, dens: 1.15, overlay: true };
    for (var hs = 0, tries = 0; hs < 620 && tries < 6000; tries++) {
      var onF = RH() < 0.22, base = onF ? fringe : scalp, sm = sample(base, RH);
      if ((onF ? fringeCut : hairCut)(sm.p)) continue;
      var dd = sub3(sm.p, crown), tg = norm3(sub3(dd, mul3(sm.n, dot3(dd, sm.n))));
      tg = norm3(add3(tg, [(RH() - 0.5) * 0.5, (RH() - 0.5) * 0.3, (RH() - 0.5) * 0.5]));
      var L = 0.011 + RH() * 0.012, r0 = add3(sm.p, mul3(sm.n, 0.0012));
      var tip = add3(add3(r0, mul3(tg, L)), mul3(sm.n, 0.0025)), lo = hy(1.683);
      if (tip[1] < lo && r0[1] > lo) tip = lerp3(r0, tip, (r0[1] - lo) / (r0[1] - tip[1]));   // 앞머리 끝은 선글라스 위에서 멈춤
      if (tip[1] < lo && sm.p[2] > 0.03) continue;
      add(cap(r0, tip, 0.0014, 0.0009, strand));
      hs++;
    }

    /* ---------- 팔 ---------- */
    if (dance) {
      [1, -1].forEach(function (s) {
        var up = s > 0 ? 2 : 3, fo = s > 0 ? 4 : 5, hx = s * ELX, inner = -s;
        add(cap([s * 0.2, SHY, 0], [hx, SHY, 0], 0.055, 0.049, {
          mat: SU, bone: up, dens: 0.9, w: function (p) { return 0.3 + 0.7 * smooth(0, 0.08, s * p[0] - 0.2); }
        }));
        add(cap([hx, SHY, 0], [hx, 1.575, 0], 0.049, 0.043, { mat: SU, bone: fo, w: 1, dens: 0.9, cut: function (p) { return p[1] > 1.575; } }));
        add(cap([hx, 1.566, 0], [hx, 1.593, 0], 0.0415, 0.0415, { mat: SH, bone: fo, w: 1, dens: 1.2, cut: function (p) { return p[1] > 1.593; } }));
        // 활짝 편 손(손바닥이 앞): 네 손가락을 부채처럼 살짝 벌리고 엄지는 안쪽으로 — 클럽에서 손 들고 흔드는 느낌
        var hand = { mat: SK, bone: fo, w: 1, dens: 1.3 };
        add(cap([hx, 1.585, 0], [hx, 1.622, 0.002], 0.028, 0.027, hand));
        add(ell([hx, 1.656, 0.002], [0.039, 0.044, 0.02], hand));
        [[0.026, 0.16, 0.07, 1.691], [0.009, 0.05, 0.078, 1.697], [-0.009, -0.06, 0.073, 1.695], [-0.026, -0.19, 0.06, 1.687]].forEach(function (g) {
          var bx = hx + inner * g[0], dx = inner * Math.sin(g[1]), dy = Math.cos(g[1]);
          var m = [bx + dx * g[2] * 0.56, g[3] + dy * g[2] * 0.56, 0.006];
          add(cap([bx, g[3] - 0.006, 0.002], m, 0.0102, 0.0094, hand));
          add(cap(m, [bx + dx * g[2], g[3] + dy * g[2], 0.014], 0.0094, 0.0082, hand));
        });
        var tb = [hx + inner * 0.032, 1.634, 0.01], tm = [hx + inner * 0.056, 1.66, 0.017];
        add(cap(tb, tm, 0.0122, 0.0108, hand));
        add(cap(tm, [hx + inner * 0.071, 1.688, 0.022], 0.0108, 0.0092, hand));
        if (s > 0) {
          var wc = [hx, 1.612, 0.043], f = basis([0, 0, 1], [0, 1, 0]);
          add(tor([hx, 1.612, 0], 0.034, 0.0075, [0, 1, 0], { mat: GO, bone: fo, w: 1, dens: 3.2 }));
          add(tor([hx, 1.612, 0.04], 0.0195, 0.0048, [0, 0, 1], { mat: GO, bone: fo, w: 1, dens: 3.5, overlay: true }));
          add(disc(wc, 0.0195, [0, 0, 1], [0, 1, 0], { bone: fo, w: 1, dens: 5, overlay: true, mat: dial(wc, f) }));
        }
      });
    } else {
      // 팔짱: 위팔은 몸 옆으로 내리고, 아래팔은 가슴 앞에서 X자로 — 시계 찬 팔(+x)이 위로 와서 손이 반대쪽 위팔을 잡는다
      var arm = { mat: SU, bone: 0, w: 1, dens: 0.9 };
      var EL = [0.232, 1.118, 0.1], ER = [-0.232, 1.108, 0.092];
      var WL = [-0.06, 1.19, 0.165], WR = [0.06, 1.165, 0.13];
      add(cap([0.205, 1.405, -0.005], EL, 0.06, 0.056, arm));
      add(cap([-0.205, 1.405, -0.005], ER, 0.06, 0.056, arm));
      add(cap(EL, WL, 0.056, 0.048, arm));
      add(cap(ER, WR, 0.055, 0.047, arm));
      var dL = norm3(sub3(WL, EL)), dR = norm3(sub3(WR, ER));
      var skin = { mat: SK, bone: 0, w: 1, dens: 1.25 };
      add(cap(add3(WL, mul3(dL, -0.012)), add3(WL, mul3(dL, 0.016)), 0.047, 0.047, { mat: SH, bone: 0, w: 1, dens: 1.2 }));
      add(cap(add3(WR, mul3(dR, -0.012)), add3(WR, mul3(dR, 0.016)), 0.046, 0.046, { mat: SH, bone: 0, w: 1, dens: 1.2 }));
      add(cap(add3(WL, mul3(dL, 0.01)), add3(WL, mul3(dL, 0.06)), 0.028, 0.027, skin));
      // 위에 온 손: 반대쪽 위팔을 감싸 쥔다(네 손가락 + 엄지)
      add(ell([-0.13, 1.207, 0.158], [0.045, 0.03, 0.02], skin));
      for (var j = 0; j < 4; j++) {
        var yj = 1.188 + 0.0135 * j;
        add(cap([-0.158, yj, 0.152], [-0.2, yj - 0.004, 0.122], 0.0088, 0.0082, skin));
        add(cap([-0.2, yj - 0.004, 0.122], [-0.226, yj - 0.006, 0.096], 0.0082, 0.0076, skin));
      }
      add(cap([-0.1, 1.226, 0.163], [-0.148, 1.247, 0.14], 0.0105, 0.0092, skin));
      // 아래 손: 반대쪽 팔 밑으로 들어가 거의 가려짐
      add(ell([0.13, 1.17, 0.118], [0.04, 0.028, 0.02], skin));
      // 금시계: 손목 둘레 줄 + 앞쪽을 향한 다이얼
      var wcc = add3(WL, mul3(dL, 0.035)), up = norm3(sub3([0, 0.35, 1], mul3(dL, dot3([0, 0.35, 1], dL))));
      add(tor(wcc, 0.034, 0.0075, dL, { mat: GO, bone: 0, w: 1, dens: 3.2 }));
      var face = add3(wcc, mul3(up, 0.042)), ff = basis(up, dL);
      add(tor(add3(wcc, mul3(up, 0.039)), 0.0195, 0.0048, up, { mat: GO, bone: 0, w: 1, dens: 3.5, overlay: true }));
      add(disc(face, 0.0195, up, dL, { bone: 0, w: 1, dens: 5, overlay: true, mat: dial(face, ff) }));
    }

    /* ---------- 다리(팔짱 자세에서만 — 허벅지까지 보임) ---------- */
    if (!dance) {
      [1, -1].forEach(function (s) {
        add(cap([s * 0.092, 0.9, 0], [s * 0.108, 0.1, 0], 0.074, 0.056, {
          mat: SU, bone: s > 0 ? 6 : 7, dens: 0.85, w: function (p) { return 1 - smooth(0.8, 0.93, p[1]); },
          cut: function (p) { return p[1] < 0.5; }
        }));
      });
    }
    return P;
  }

  /* ---------- 모양별: 거리(SDF) · 표면 넓이 · 표면에서 점 하나 · 감싸는 구 ---------- */
  function sdf(pr, p) {
    if (pr.t === 'e') {
      var q = sub3(p, pr.c), r = pr.r;
      var k0 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]);
      var k1 = Math.hypot(q[0] / (r[0] * r[0]), q[1] / (r[1] * r[1]), q[2] / (r[2] * r[2]));
      return k1 > 0 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]);
    }
    if (pr.t === 'c') {
      var pa = sub3(p, pr.a), ba = sub3(pr.b, pr.a);
      var h = clamp(dot3(pa, ba) / dot3(ba, ba), 0, 1);
      return len3([pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h]) - (pr.ra + (pr.rb - pr.ra) * h);
    }
    if (pr.t === 'l') {
      var P0 = pr.prof, y0 = P0[0][0], y1 = P0[P0.length - 1][0];
      if (p[1] < y0 || p[1] > y1) return Math.max(y0 - p[1], p[1] - y1);
      var L = latheAt(pr, p[1]);
      return (Math.hypot(p[0] / L[0], p[2] / L[1]) - 1) * Math.min(L[0], L[1]);
    }
    if (pr.t === 't') {
      var t = sub3(p, pr.c), hh = dot3(t, pr.n), rv = sub3(t, mul3(pr.n, hh));
      return Math.hypot(len3(rv) - pr.R, hh) - pr.rr;
    }
    return 1;
  }
  function area(pr) {
    if (pr.t === 'e') {
      var a = pr.r[0], b = pr.r[1], c = pr.r[2], k = 1.6075;
      return 4 * Math.PI * Math.pow((Math.pow(a * b, k) + Math.pow(a * c, k) + Math.pow(b * c, k)) / 3, 1 / k);
    }
    if (pr.t === 'c') { var L = len3(sub3(pr.b, pr.a)); return Math.PI * (pr.ra + pr.rb) * L + 2 * Math.PI * (pr.ra * pr.ra + pr.rb * pr.rb); }
    if (pr.t === 't') return 4 * Math.PI * Math.PI * pr.R * pr.rr;
    if (pr.t === 'l') {
      var A = 0, Q = pr.prof;
      for (var i = 0; i < Q.length - 1; i++) {
        var ra = (Q[i][1] + Q[i + 1][1]) / 2, rb = (Q[i][2] + Q[i + 1][2]) / 2;
        A += Math.PI * (3 * (ra + rb) - Math.sqrt((3 * ra + rb) * (ra + 3 * rb))) * Math.hypot(Q[i + 1][0] - Q[i][0], Math.abs(Q[i + 1][1] - Q[i][1]));
      }
      return A;
    }
    return Math.PI * pr.rad * pr.rad;
  }
  function randDir(R) {
    var x, y, z, l;
    do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 1e-4);
    l = Math.sqrt(l); return [x / l, y / l, z / l];
  }
  function sample(pr, R) {
    if (pr.t === 'e') {
      var u = randDir(R), r = pr.r;
      return { p: [pr.c[0] + r[0] * u[0], pr.c[1] + r[1] * u[1], pr.c[2] + r[2] * u[2]], n: norm3([u[0] / r[0], u[1] / r[1], u[2] / r[2]]) };
    }
    if (pr.t === 'c') {
      var ba = sub3(pr.b, pr.a), L = len3(ba), ax = norm3(ba);
      var e1 = norm3(cross3(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = cross3(ax, e1);
      var side = Math.PI * (pr.ra + pr.rb) * L, caps = 2 * Math.PI * (pr.ra * pr.ra + pr.rb * pr.rb);
      if (R() * (side + caps) < side) {
        var h = R(), rad = pr.ra + (pr.rb - pr.ra) * h, ph = R() * Math.PI * 2;
        var d = [e1[0] * Math.cos(ph) + e2[0] * Math.sin(ph), e1[1] * Math.cos(ph) + e2[1] * Math.sin(ph), e1[2] * Math.cos(ph) + e2[2] * Math.sin(ph)];
        return { p: [pr.a[0] + ba[0] * h + d[0] * rad, pr.a[1] + ba[1] * h + d[1] * rad, pr.a[2] + ba[2] * h + d[2] * rad], n: d };
      }
      var atB = R() * (pr.ra * pr.ra + pr.rb * pr.rb) < pr.rb * pr.rb, end = atB ? pr.b : pr.a, rr = atB ? pr.rb : pr.ra;
      var v = randDir(R), out = atB ? ax : [-ax[0], -ax[1], -ax[2]];
      if (dot3(v, out) < 0) v = [-v[0], -v[1], -v[2]];
      return { p: [end[0] + v[0] * rr, end[1] + v[1] * rr, end[2] + v[2] * rr], n: v };
    }
    if (pr.t === 't') {
      var th, ph2;
      do { th = R() * Math.PI * 2; ph2 = R() * Math.PI * 2; } while (R() > (pr.R + pr.rr * Math.cos(ph2)) / (pr.R + pr.rr));
      var ring = pr.R + pr.rr * Math.cos(ph2), E1 = pr.f.e1, E2 = pr.f.e2, N = pr.n;
      var radial = add3(mul3(E1, Math.cos(th)), mul3(E2, Math.sin(th)));
      return { p: add3(pr.c, add3(mul3(radial, ring), mul3(N, pr.rr * Math.sin(ph2)))), n: add3(mul3(radial, Math.cos(ph2)), mul3(N, Math.sin(ph2))) };
    }
    if (pr.t === 'l') {
      var Q = pr.prof, y0 = Q[0][0], y1 = Q[Q.length - 1][0], mx = 0, y, La, k;
      for (k = 0; k < Q.length; k++) mx = Math.max(mx, Q[k][1] + Q[k][2]);
      do { y = y0 + R() * (y1 - y0); La = latheAt(pr, y); } while (R() * mx * 1.6 > (La[0] + La[1]) * Math.hypot(1, (La[2] + La[3]) / 2));
      var ang = R() * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
      return { p: [La[0] * ca, y, La[1] * sa], n: norm3([ca / La[0], -(ca * ca * La[2] / La[0] + sa * sa * La[3] / La[1]), sa / La[1]]) };
    }
    var rd = pr.rad * Math.sqrt(R()), an = R() * Math.PI * 2;
    return { p: add3(pr.c, add3(mul3(pr.f.e1, rd * Math.cos(an)), add3(mul3(pr.f.e2, rd * Math.sin(an)), mul3(pr.n, (R() - 0.5) * 0.002)))), n: pr.n };
  }
  function bsphere(pr) {
    if (pr.t === 'e') return { c: pr.c, r: Math.max(pr.r[0], pr.r[1], pr.r[2]) + 0.01 };
    if (pr.t === 'c') return { c: lerp3(pr.a, pr.b, 0.5), r: len3(sub3(pr.b, pr.a)) / 2 + Math.max(pr.ra, pr.rb) + 0.01 };
    if (pr.t === 't') return { c: pr.c, r: pr.R + pr.rr + 0.01 };
    if (pr.t === 'l') { var Q = pr.prof, a = Q[0][0], b = Q[Q.length - 1][0], m = 0; Q.forEach(function (q) { m = Math.max(m, q[1], q[2]); }); return { c: [0, (a + b) / 2, 0], r: Math.hypot((b - a) / 2, m) + 0.01 }; }
    return { c: pr.c, r: pr.rad + 0.01 };
  }

  /* 점 구름 — 한 점 = [위치3 · 법선3 · (뼈, 무게, 재질, 난수) · 흩어질 방향3] = 13개 숫자.
     조금씩 나눠 만들 수 있다(builder.step(ms)): 인트로가 도는 사이 다음 화면의 남자를 끊김 없이 미리 만든다. */
  var STRIDE = 13, BUILDERS = {};
  function builder(pose, N) {
    var key = pose + ':' + N;
    if (BUILDERS[key]) return BUILDERS[key];
    var R = rng(pose === 'cross' ? 4242 : 20261210), P = buildModel(pose), tot = 0;
    P.forEach(function (pr) { pr.A = area(pr) * (pr.dens || 1); pr.B = bsphere(pr); tot += pr.A; });
    var occ = P.filter(function (q) { return !q.overlay && q.t !== 'd'; });
    var out = new Float32Array(Math.ceil(N * 1.7) * STRIDE), n = 0, i = 0, k = 0;
    var B = { done: false, data: null, count: 0 };
    B.step = function (ms) {
      if (B.done) return true;
      var t0 = now();
      while (i < P.length) {
        var pr = P[i], want = Math.round(N * 1.5 * pr.A / tot);
        while (k < want) {
          k++;
          var s = sample(pr, R), p = s.p, ok = true, j;
          if (pr.cut && pr.cut(p)) continue;
          if (!pr.overlay) {
            for (j = 0; j < occ.length; j++) {
              var q = occ[j];
              if (q === pr) continue;
              var dx = p[0] - q.B.c[0], dy = p[1] - q.B.c[1], dz = p[2] - q.B.c[2];
              if (dx * dx + dy * dy + dz * dz > q.B.r * q.B.r) continue;
              if (q.cut && q.cut(p)) continue;
              if (sdf(q, p) < -0.0025) { ok = false; break; }
            }
          }
          if (ok && n * STRIDE < out.length) {
            var bone = typeof pr.bone === 'function' ? pr.bone(p) : pr.bone;
            var w = typeof pr.w === 'function' ? pr.w(p) : pr.w;
            var mat = typeof pr.mat === 'function' ? pr.mat(p, s.n) : pr.mat;
            if (pr.fuzz) p = add3(p, mul3(s.n, pr.fuzz * R()));
            var dir = randDir(R), o = n * STRIDE;
            out[o] = p[0]; out[o + 1] = p[1]; out[o + 2] = p[2];
            out[o + 3] = s.n[0]; out[o + 4] = s.n[1]; out[o + 5] = s.n[2];
            out[o + 6] = bone; out[o + 7] = w; out[o + 8] = mat; out[o + 9] = R();
            out[o + 10] = dir[0]; out[o + 11] = dir[1]; out[o + 12] = dir[2];
            n++;
          }
          if ((k & 127) === 0 && now() - t0 > ms) return false;
        }
        i++; k = 0;
      }
      B.done = true; B.data = out.subarray(0, n * STRIDE); B.count = n;
      return true;
    };
    BUILDERS[key] = B;
    return B;
  }
  function pointsFor(pose) { return pose === 'cross' ? (MOBILE ? 90000 : 170000) : (MOBILE ? 80000 : 150000); }

  /* ---------- 4x4 행렬(열 우선) ---------- */
  function mI() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function mMul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function mT(x, y, z) { var m = mI(); m[12] = x; m[13] = y; m[14] = z; return m; }
  function mS(x, y, z) { var m = mI(); m[0] = x; m[5] = y; m[10] = z; return m; }
  function mRz(a) { var c = Math.cos(a), s = Math.sin(a), m = mI(); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; }
  function mRx(a) { var c = Math.cos(a), s = Math.sin(a), m = mI(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }
  function mRy(a) { var c = Math.cos(a), s = Math.sin(a), m = mI(); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }
  function about(p, m) { return mMul(mT(p[0], p[1], p[2]), mMul(m, mT(-p[0], -p[1], -p[2]))); }
  function mPersp(fovy, asp, n, f) {
    var t = 1 / Math.tan(fovy / 2), m = new Array(16).fill(0);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f);
    return m;
  }

  var VS = '#version 300 es\n' +
    'layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aInfo; layout(location=3) in vec3 aDir;\n' +
    'uniform mat4 uM[8]; uniform mat4 uView; uniform mat4 uProj;\n' +
    'uniform float uTime, uSize, uDpr, uAsm, uAspect, uMouseAmt, uRef, uPass, uCut;\n' +
    'uniform vec2 uMouse; uniform float uBig;\n' +
    'out vec3 vCol; out float vA;\n' +
    'void main(){\n' +
    '  int bone = int(aInfo.x + .5); float w = aInfo.y; int mat = int(aInfo.z + .5); float rnd = aInfo.w;\n' +
    '  if (uPass > .5 && fract(rnd * 7.31) > .3) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vCol = vec3(0.); vA = 0.; return; }\n' +
    '  mat4 B = uM[0]; mat4 X = uM[bone];\n' +
    '  vec4 p = mix(B * vec4(aPos, 1.), X * vec4(aPos, 1.), w);\n' +
    '  vec3 n = normalize(mix(mat3(B) * aNrm, mat3(X) * aNrm, w));\n' +
    '  float cutY = p.y;\n' +
    '  p.xyz += n * sin(uTime * 1.7 + rnd * 40.) * .0012;\n' +
    '  float k = clamp(uAsm * 1.6 - rnd * .6, 0., 1.); k = k * k * (3. - 2. * k);\n' +
    '  p.xyz += (aDir + vec3(0., .25, 0.)) * (1. - k) * (.3 + rnd * .75);\n' +
    '  vec4 vp = uView * p; vec3 vn = normalize(mat3(uView) * n); vec3 V = normalize(-vp.xyz);\n' +
    '  vec4 cp = uProj * vp;\n' +
    '  vec2 d = (cp.xy / cp.w - uMouse) * vec2(uAspect, 1.);\n' +
    '  float f = uMouseAmt * exp(-dot(d, d) / (.018 + .05 * uBig));\n' +
    '  cp.xy += normalize(d + aDir.xy * .8 + 1e-4) * f * (.1 + .16 * uBig) * cp.w;\n' +
    '  gl_Position = cp;\n' +
    '  float big = mat == 4 ? 1.35 : (mat == 2 || mat == 10 || mat == 11 ? 1.1 : 1.);\n' +
    '  float ps = uSize * uDpr * uRef / cp.w * big;\n' +
    '  gl_PointSize = uPass > .5 ? ps * 5. : clamp(ps, 1., 8. * uDpr);\n' +
    '  vec3 L1 = normalize(vec3(-.62, .42, .66)), L2 = normalize(vec3(.75, .05, .55));\n' +
    '  float d1 = max(dot(vn, L1), 0.), d2 = max(dot(vn, L2), 0.);\n' +
    '  float rim = pow(1. - max(dot(vn, V), 0.), 2.4);\n' +
    '  float sp = pow(max(dot(reflect(-L1, vn), V), 0.), 20.);\n' +
    '  float glint = pow(.5 + .5 * sin(uTime * 2.3 + rnd * 91.), 14.);\n' +
    '  vec3 cy = vec3(.3, .78, 1.), vi = vec3(.68, .36, 1.);\n' +
    '  vec3 iri = mix(vec3(.25, .75, 1.), vec3(1., .35, .85), clamp(vn.x * .6 + .5 + (p.y - 1.3) * .5, 0., 1.));\n' +
    '  vec3 c;\n' +
    '  if (mat == 0) c = vec3(.05, .06, .3) + d1 * cy * .62 + d2 * vi * .75 + rim * iri * .75 + sp * vec3(1., .9, 1.) * .45;\n' +
    '  else if (mat == 1) c = vec3(.006, .007, .012) + d1 * vec3(.016, .02, .032) + d2 * vec3(.022, .015, .032) + rim * iri * .42 + sp * vec3(.35, .4, .6) * .3 + glint * vec3(.3, .35, .6) * step(.9, rnd);\n' +
    '  else if (mat == 2) c = vec3(.5, .56, .78) + d1 * vec3(.45, .48, .5) + d2 * vec3(.3, .22, .4) + rim * .25;\n' +
    '  else if (mat == 3) c = vec3(.015, .012, .03) + d1 * vec3(.08, .06, .16) + d2 * vec3(.14, .05, .2) + sp * vec3(.6, .45, 1.) + rim * vec3(.4, .25, .9) * .5;\n' +
    '  else if (mat == 4) c = vec3(1., .72, .25) * (.6 + .8 * d1 + .4 * d2) + sp * vec3(1., .95, .75) * 1.8 + glint * vec3(1., .88, .55) * 1.6;\n' +
    '  else if (mat == 5) c = vec3(.01, .01, .03) + sp * vec3(.25, .25, .4);\n' +
    '  else if (mat == 6) c = vec3(.01, .012, .03) + sp * vec3(.8, .9, 1.) * 2. + rim * iri * .9 + d2 * vec3(.08, .03, .14);\n' +
    '  else if (mat == 7) c = vec3(.014, .012, .035) + d1 * vec3(.06, .06, .16) + d2 * vec3(.11, .05, .16) + rim * iri * .45;\n' +
    '  else if (mat == 12) c = vec3(.04, .04, .1) + d1 * vec3(.17, .19, .4) + d2 * vec3(.25, .12, .34) + rim * iri * .42 + sp * vec3(.7, .75, 1.) * .55;\n' +
    '  else if (mat == 8) c = vec3(.01, .01, .02) + sp * vec3(.7, .8, 1.) * 1.5 + rim * iri * .4;\n' +
    '  else if (mat == 10) c = vec3(.4, .43, .58) + d1 * vec3(.42, .46, .52) + d2 * vec3(.32, .24, .42) + rim * iri * .45 + sp * .35;\n' +
    '  else if (mat == 11) c = vec3(.62, .56, .46) + d1 * vec3(.38, .34, .26) + rim * .25;\n' +
    '  else c = vec3(.03, .035, .08) + d1 * vec3(.12, .18, .36) + d2 * vec3(.2, .12, .34) + rim * vec3(.35, .45, 1.) * .8 + sp * vec3(.6, .7, 1.);\n' +
    '  float scan = .86 + .14 * sin(p.y * 80. - uTime * 2.2);\n' +
    '  vCol = c * scan * (.85 + .3 * rnd);\n' +
    '  vA = (.2 + .8 * k) * (uPass > .5 ? .055 : 1.) * smoothstep(uCut - .16, uCut + .04, cutY);\n' +
    '}';
  var FS = '#version 300 es\nprecision highp float;\nin vec3 vCol; in float vA; uniform float uBright, uPass, uOcc; out vec4 o;\n' +
    'void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.; if (r > 1.) discard;\n' +
    '  if (uPass > .5) { float s = exp(-r * 3.5) * (1. - r); o = vec4(vCol * s * uBright * vA, s * uOcc * vA * 18.); return; }\n' +
    '  float a = 1. - r * r;\n' +
    '  float g = a * uBright * vA; o = vec4(vCol * g, min(g, 1.) * .6); }';

  /* 화면 구도: cy 가운데 높이 · h 보이는 높이 · w(세로 화면 wN) 보이는 폭 · cut 이 높이 아래는 어둠 속으로 */
  var FRAMES = {
    bust: { cy: 1.5, cyN: 1.3, h: 1.0, w: 1.42, wN: 1.17, size: 2.0, bright: 1.1, cut: 1.12 },
    cross: { cy: 1.47, h: 1.06, w: 0.84, wN: 0.74, size: 1.85, bright: 1.1, cut: 1.05 }
  };

  /* =====================================================================
     GaFigure.create(canvas, { pose: 'dance'|'cross', frame, beat(), yaw, interactive })
     ===================================================================== */
  function createFigure(canvas, opts) {
    opts = opts || {};
    var gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    var pose = opts.pose === 'cross' ? 'cross' : 'dance';
    var bld = builder(pose, pointsFor(pose)), t0b = now();
    bld.step(Infinity);
    var buildMs = now() - t0b;
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, bld.data, gl.STATIC_DRAW);
    var S4 = STRIDE * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S4, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S4, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, S4, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, S4, 40);
    var U = {};
    ['uM', 'uView', 'uProj', 'uTime', 'uSize', 'uDpr', 'uAsm', 'uAspect', 'uMouseAmt', 'uMouse', 'uBig', 'uBright', 'uRef', 'uPass', 'uOcc', 'uCut'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });

    var fr = opts.frame || (pose === 'cross' ? FRAMES.cross : FRAMES.bust);
    var asm = 0, asmFrom = 0, asmTo = 0, asmT0 = 0, asmDur = 1;
    var mouse = { x: 9, y: 9, tx: 9, ty: 9, amt: 0, last: 0, big: 0 };
    var running = false, raf = 0, t0 = now(), visible = true, mats = new Float32Array(128), W_ = 0, H_ = 0, lastT = 0;
    var J = { th: 0, nod: 0, alt: 0, bob: 0, amp: 0 };

    function resize() {
      var w = Math.max(1, Math.round(canvas.clientWidth * DPR)), h = Math.max(1, Math.round(canvas.clientHeight * DPR));
      if (w !== W_ || h !== H_) { W_ = canvas.width = w; H_ = canvas.height = h; }
    }
    function setMats(M) { for (var i = 0; i < 8; i++) for (var k = 0; k < 16; k++) mats[i * 16 + k] = M[i][k]; }
    function poseDance(t, dt) {
      // 비트(박) 단위 시간: 음악이 나오면 음악 시계, 아니면 같은 BPM 으로 혼자 센다
      var b = opts.beat ? opts.beat() : t * BPM / 60;
      if (b == null || b !== b) b = t * BPM / 60;
      var ph = b - Math.floor(b);
      var amp = REDUCE ? 0 : smooth(-1.6, 0.05, b);                         // 드롭 전엔 살살, 드롭부터 제대로
      var pump = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * ph), 0.75);    // 박마다 위(1) ↔ 박 사이 아래(0)
      var tgt = { th: (-0.16 + 0.42 * pump) * amp, nod: pump * amp, alt: Math.sin(Math.PI * b) * amp, bob: pump * amp, amp: amp };
      var a = Math.min(1, dt * 26);
      for (var key in J) J[key] += (tgt[key] - J[key]) * a;
      var body = mMul(mT(0, -0.017 * J.bob, 0), about(HIP, mMul(mRz(0.03 * J.alt), mRy(0.07 * J.alt))));
      var head = mMul(body, about(NECK, mMul(mRx(0.075 * J.nod), mRz(-0.045 * J.alt))));
      var upL = mMul(body, about([SHX, SHY, 0], mRz(J.th)));
      var upR = mMul(body, about([-SHX, SHY, 0], mRz(-J.th)));
      var foL = mMul(upL, about([ELX, SHY, 0], mRz(-J.th * 0.85)));
      var foR = mMul(upR, about([-ELX, SHY, 0], mRz(J.th * 0.85)));
      setMats([body, head, upL, upR, foL, foR, mI(), mI()]);
      return { beat: b, kick: b >= 0 ? Math.exp(-ph * 6) * amp : 0 };
    }
    function poseCross(t) {
      // 팔짱 끼고 가만히 — 숨 쉬는 정도만
      var br = REDUCE ? 0 : Math.sin(t * 1.25);
      var body = about([0, 1.0, 0], mS(1 + 0.004 * br, 1 + 0.005 * br, 1 + 0.008 * br));
      var head = mMul(body, about(NECK, mRx(REDUCE ? 0 : 0.012 * Math.sin(t * 0.55))));
      setMats([body, head, body, body, body, body, mI(), mI()]);
      return null;
    }
    var info = null, yawS = null;
    function frame(nw) {
      raf = running ? requestAnimationFrame(frame) : 0;
      if (!visible || D.hidden) return;
      resize();
      var t = (nw - t0) / 1000, dt = clamp(t - lastT, 0, 0.1); lastT = t;
      if (asmT0) { var e = clamp((nw - asmT0) / (asmDur * 1000), 0, 1); asm = asmFrom + (asmTo - asmFrom) * (e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2); }
      mouse.x += (mouse.tx - mouse.x) * 0.18; mouse.y += (mouse.ty - mouse.y) * 0.18;
      mouse.amt *= 0.94; mouse.big *= 0.965;
      var asp = W_ / H_, fov = 26 * Math.PI / 180, th = Math.tan(fov / 2);
      var dist = Math.max(fr.h / 2 / th, (asp < 0.8 && fr.wN ? fr.wN : fr.w) / 2 / (th * asp)) + 0.25;
      var yaw = opts.yaw != null ? opts.yaw : (REDUCE ? 0.12 : 0.13 * Math.sin(t * 0.6));
      var cyF = asp < 0.8 && fr.cyN != null ? fr.cyN : fr.cy;
      yawS = yawS == null ? yaw : yawS + (yaw - yawS) * Math.min(1, dt * 5);
      var view = mMul(mT(0, -cyF, -dist), mRy(yawS));
      info = pose === 'cross' ? poseCross(t) : poseDance(t, dt);
      gl.viewport(0, 0, W_, H_);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniformMatrix4fv(U.uM, false, mats);
      gl.uniformMatrix4fv(U.uView, false, new Float32Array(view));
      gl.uniformMatrix4fv(U.uProj, false, new Float32Array(mPersp(fov, asp, 0.1, 30)));
      // 작은 화면에선 점이 몰려 하얗게 뭉개지고, 큰 화면(아이패드 등)에선 듬성듬성해진다 → 화면에 덮이는 정도(cov)에 맞춰 점 크기 · 밝기를 조절
      var ppm = H_ / (2 * th * dist), cov = bld.count * fr.size * fr.size * DPR * DPR / (ppm * ppm), fk = Math.min(2, 0.9 / Math.max(cov, 1e-3));
      gl.uniform1f(U.uTime, t); gl.uniform1f(U.uSize, fr.size * Math.pow(fk, 0.3)); gl.uniform1f(U.uDpr, DPR); gl.uniform1f(U.uRef, dist);
      gl.uniform1f(U.uAsm, asm); gl.uniform1f(U.uAspect, asp); gl.uniform1f(U.uMouseAmt, mouse.amt); gl.uniform2f(U.uMouse, mouse.x, mouse.y); gl.uniform1f(U.uBig, mouse.big);
      gl.uniform1f(U.uCut, fr.cut || -9);
      gl.uniform1f(U.uBright, fr.bright * Math.pow(fk, 0.4)); gl.uniform1f(U.uOcc, opts.occlude == null ? 0.3 : opts.occlude);
      if (opts.glow !== false) { gl.uniform1f(U.uPass, 1); gl.drawArrays(gl.POINTS, 0, bld.count); }
      gl.uniform1f(U.uPass, 0); gl.drawArrays(gl.POINTS, 0, bld.count);
      if (opts.onFrame) opts.onFrame(info);
    }
    var api = {
      count: bld.count, buildMs: buildMs,
      start: function () { if (!running) { running = true; raf = requestAnimationFrame(frame); } return api; },
      stop: function () { running = false; cancelAnimationFrame(raf); return api; },
      assemble: function (to, dur) { asmFrom = asm; asmTo = to; asmDur = dur || 1; asmT0 = now(); if (REDUCE) { asm = to; asmT0 = 0; } return api; },
      setVisible: function (v) { visible = v; },
      pointer: function (nx, ny) {
        var tn = now(), sp = mouse.tx < 5 ? Math.hypot(nx - mouse.tx, ny - mouse.ty) / Math.max(1, tn - mouse.last) * 16 : 0;
        if (mouse.tx >= 5) { mouse.x = nx; mouse.y = ny; }
        mouse.tx = nx; mouse.ty = ny; mouse.last = tn;
        if (opts.interactive && !REDUCE) mouse.amt = Math.min(1, mouse.amt + sp * 6 + 0.04);
      },
      leave: function () { mouse.tx = 9; mouse.ty = 9; },
      // 톡 건드리기(터치 · 클릭): 그 자리의 점들이 확 흩어졌다가 다시 모인다
      poke: function (nx, ny, a) { mouse.x = mouse.tx = nx; mouse.y = mouse.ty = ny; mouse.last = now(); if (!REDUCE) { mouse.amt = Math.max(mouse.amt, a == null ? 0.9 : a); mouse.big = 1; } },
      setYaw: function (v) { opts.yaw = v; },
      destroy: function () {
        api.stop();
        try { gl.deleteBuffer(buf); gl.deleteProgram(prog); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { /* 무시 */ }
      }
    };
    return api;
  }

  function makeDots(canvas, text, o) {
    o = o || {};
    var size = o.size || 100, pitch = o.pitch || Math.max(3, size / 10.5);
    var m = D.createElement('canvas').getContext('2d', { willReadFrequently: true });
    var font = o.font ? o.font.replace('{size}', size) : (o.weight || 800) + ' ' + size + 'px ' + FONT;
    m.font = font;
    var ls = o.spacing ? o.spacing * size : 0;
    if (ls && 'letterSpacing' in m) m.letterSpacing = ls + 'px';
    var mt = m.measureText(text);
    var asc = Math.ceil(mt.actualBoundingBoxAscent || size * 0.75), desc = Math.ceil(mt.actualBoundingBoxDescent || size * 0.2);
    var pad = Math.ceil(pitch * 1.5), w = Math.ceil(mt.width) + pad * 2, h = asc + desc + pad * 2;
    m.canvas.width = w; m.canvas.height = h;
    m.font = font; if (ls && 'letterSpacing' in m) m.letterSpacing = ls + 'px';
    m.fillStyle = '#fff'; m.textBaseline = 'alphabetic'; m.fillText(text, pad, pad + asc);
    var img = m.getImageData(0, 0, w, h).data, R = rng(text.length * 7919 + Math.round(size)), dots = [];
    function al(x, y) { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= w || y >= h ? 0 : img[(y * w + x) * 4 + 3] / 255; }
    for (var y = pitch / 2; y < h; y += pitch) for (var x = pitch / 2; x < w; x += pitch) {
      var cov = 0;
      for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) cov += al(x + i * pitch / 3, y + j * pitch / 3);
      cov /= 9;
      if (cov > 0.1) dots.push({ x: x, y: y, r: pitch * 0.46 * Math.sqrt(cov), d: (o.delay || 0) + (1 - y / h) * (o.spread == null ? 0.45 : o.spread) + R() * (o.jitter == null ? 0.25 : o.jitter) });
    }
    canvas.width = Math.round(w * DPR); canvas.height = Math.round(h * DPR);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d'), rise = pitch * 4, dur = o.dur || 0.55;
    if (o.solid) {
      // 도트가 아닌 그냥 깔끔한 글씨(예: "and") — 같은 기준선 · 같은 방식으로 떠오름
      return {
        w: w, h: h, pitch: pitch, count: 0, base: desc + pad, canvas: canvas,
        draw: function (t) {
          var q = clamp((t - (o.delay || 0)) / (dur * 1.4), 0, 1), e = 1 - Math.pow(1 - q, 3);
          ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, w, h);
          ctx.font = font; if (ls && 'letterSpacing' in ctx) ctx.letterSpacing = ls + 'px';
          ctx.globalAlpha = e; ctx.fillStyle = o.color || '#fff'; ctx.textBaseline = 'alphabetic';
          ctx.fillText(text, pad, pad + asc + (1 - e) * rise);
          return q >= 1;
        }
      };
    }
    function draw(t) {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = o.color || '#fff'; ctx.beginPath();
      var done = true;
      for (var k = 0; k < dots.length; k++) {
        var dt = dots[k], p = (t - dt.d) / dur;
        if (p <= 0) { done = false; continue; }
        if (p < 1) done = false; else p = 1;
        var e = 1 - Math.pow(1 - p, 3), yy = dt.y + (1 - e) * rise, rr = dt.r * e;
        ctx.moveTo(dt.x + rr, yy); ctx.arc(dt.x, yy, rr, 0, Math.PI * 2);
      }
      ctx.fill();
      return done;
    }
    return { draw: draw, w: w, h: h, pitch: pitch, count: dots.length, base: desc + pad, canvas: canvas };
  }
  function animateDots(list, onDone) {
    var t0 = performance.now();
    (function loop(now) {
      var t = (now - t0) / 1000, all = true;
      for (var i = 0; i < list.length; i++) if (!list[i].draw(REDUCE ? 99 : t)) all = false;
      if (!all) requestAnimationFrame(loop); else if (onDone) onDone();
    })(t0);
  }
  function fontsReady(ms) {
    var p = D.fonts && D.fonts.load ? Promise.all([D.fonts.load('800 100px "Bricolage Grotesque"'), D.fonts.load('italic 400 100px "Instrument Serif"'), D.fonts.ready]) : Promise.resolve();
    return Promise.race([p, new Promise(function (r) { setTimeout(r, ms); })]);
  }

  W.GaFigure = {
    create: createFigure,
    prepare: function (pose) { return builder(pose, pointsFor(pose)); },
    frames: FRAMES,
    supported: function () { try { return !!D.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
  };
  W.GaDots = { make: makeDots, animate: animateDots, fontsReady: fontsReady };

  /* =====================================================================
     인트로(약 5초): 비트가 떨어지는 순간(드롭) 글씨가 떠오르고, 남자는 박자에 맞춰 팔을 펌핑 → 첫 화면으로
     소리: 브라우저가 자동 재생을 허락하면 빌드업부터 바로, 막으면 "TAP FOR SOUND" — 누르는 순간 드롭부터 시작(그만큼 인트로가 늘어남)
     ===================================================================== */
  var HTML = D.documentElement;
  var listeners = [], exitedAll = false;
  W.GaIntro = { onExit: function (fn) { if (exitedAll) setTimeout(fn, 0); else listeners.push(fn); } };
  function fireExit() { exitedAll = true; var l = listeners.slice(); listeners = []; l.forEach(function (f) { try { f(); } catch (e) { /* 무시 */ } }); }

  function runIntro() {
    var el = D.querySelector('.intro');
    if (!el || !HTML.classList.contains('intro-on')) { fireExit(); return; }
    W.GaIntroRunning = true;
    var club = W.GaClub, snd = W.GaSound, start = now(), LEN = 5000, MAX = 10000;
    var dropT = start + 1000, endAt = start + LEN, exited = false, music = false, words = [];
    el.classList.add('run');
    if (snd && snd.hold) snd.hold(true);

    function beat() {
      var b = club && music ? club.beats() : null;
      return b != null ? b : (now() - dropT) / 1000 * BPM / 60;
    }
    var fig = null;
    try { fig = createFigure(el.querySelector('.intro-fig'), { pose: 'dance', beat: beat }); } catch (e) { fig = null; }
    if (fig) fig.start().assemble(1, 0.95);
    var heroB = W.GaFigure.supported() ? builder('cross', pointsFor('cross')) : null;

    function setSound(s) { el.classList.toggle('snd-on', s === 'on'); el.classList.toggle('snd-ask', s === 'ask'); }
    function startMusic(build) {
      if (!club || exited || music) return false;
      if (!club.start({ build: build })) return false;
      music = true; setSound('on');
      var t = now();
      dropT = t + 60 + (build ? 2 * 60000 / BPM : 0);
      if (!build) endAt = Math.min(start + MAX, Math.max(endAt, t + 4200));
      return true;
    }
    function toggleSound(e) {
      if (e) e.stopPropagation();
      if (exited) return;
      if (music) { club.stop(0.35); music = false; setSound('ask'); if (snd) snd.setOn(false); return; }
      if (startMusic(false) && snd) { snd.hold(true); snd.setOn(true); }
    }
    var pref = null;
    try { pref = W.localStorage.getItem('ga-sound'); } catch (e) { /* 무시 */ }
    if (club && pref !== '0') {
      club.prime().then(function (ok) {
        if (exited || music) return;
        if (ok) startMusic(now() - start < 450); else setSound('ask');
      });
    } else setSound('ask');

    // 글씨: 드롭 순간부터 아래에서 위로 떠오른다
    fontsReady(600).then(function () {
      if (exited) return;
      var vw = Math.min(innerWidth, 1600);
      // 첫 줄("$tudy Hard and")이 글자 크기의 약 7배 폭 → 화면 폭의 90% 안에 들어가게
      var size = clamp(Math.min(vw * (vw < 700 ? 0.15 : 0.084), (vw * 0.9 - 30) / 7.1), 30, 132);
      var delay0 = Math.max(0, (dropT - now()) / 1000);
      el.querySelectorAll('canvas[data-word]').forEach(function (c) {
        var solid = c.hasAttribute('data-solid');
        words.push(makeDots(c, c.getAttribute('data-word'), {
          size: solid ? size * 0.74 : size, pitch: size / 10.5, color: c.getAttribute('data-color') || '#fff',
          font: solid ? 'italic 400 {size}px "Instrument Serif", Georgia, serif' : null, solid: solid,
          delay: delay0 + parseFloat(c.getAttribute('data-delay') || 0), spread: 0.42, jitter: 0.18, dur: 0.5
        }));
      });
      var base = Math.max.apply(null, words.map(function (w) { return w.base; }));
      words.forEach(function (w) { w.canvas.style.marginBottom = (base - w.base) + 'px'; });
      el.classList.add('words-on');
      animateDots(words);
    });

    // 매 프레임: 킥마다 글씨 · 빛이 살짝 튀게(--kick), 끝 시간 확인, 다음 화면 남자 미리 만들기
    (function tick() {
      if (exited) return;
      requestAnimationFrame(tick);
      var t = now(), b = beat(), ph = b - Math.floor(b);
      el.style.setProperty('--kick', (b >= 0 && !REDUCE ? Math.exp(-ph * 5.5) : 0).toFixed(3));
      if (heroB && !heroB.done && t - start > 2400) heroB.step(4);
      if (t >= endAt) exit();
    })();

    var chip = el.querySelector('.intro-sound'), skip = el.querySelector('.intro-skip');
    if (chip) chip.addEventListener('click', toggleSound);
    if (skip) skip.addEventListener('click', function (e) { e.stopPropagation(); exit(); });
    el.addEventListener('click', function () { if (!music) toggleSound(); });
    el.addEventListener('wheel', exit, { passive: true });
    var ty = null;
    el.addEventListener('touchstart', function (e) { ty = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchmove', function (e) { if (ty != null && Math.abs(e.touches[0].clientY - ty) > 40) exit(); }, { passive: true });
    function onKey(e) {
      if (exited) { D.removeEventListener('keydown', onKey); return; }
      if (e.target && e.target.closest && e.target.closest('.intro button')) return;
      if (['Escape', 'Enter', 'ArrowDown', 'PageDown', ' ', 'Spacebar'].indexOf(e.key) >= 0) exit();
    }
    D.addEventListener('keydown', onKey);

    function exit() {
      if (exited) return;
      exited = true;
      el.classList.add('out');
      if (fig) fig.assemble(0, 0.8);
      var had = music;
      if (club && club.playing()) club.stop(1.3);
      if (snd && snd.hold) setTimeout(function () { snd.hold(false); }, had ? 1000 : 0);
      HTML.classList.remove('intro-on');
      fireExit();
      setTimeout(function () { if (fig) fig.destroy(); el.remove(); }, 1150);
    }
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', runIntro); else runIntro();
})(window, document);
