/* GA. — 첫 화면 그래픽
   1) GaFigure: 빛나는 파티클로 만든 '검정 양복 · 금시계' 남자(WebGL2). 두 팔을 90도로 들고 검지를 세운 채 위아래로 춤춘다.
      사람 스캔 파일 없이, 타원체 · 캡슐 · 도넛 모양을 이어 붙인 몸의 표면에서 점을 뽑아 만든다(전부 이 파일 안에서 계산).
   2) GaDots: 글자를 LED 도트로 바꿔 아래에서 위로 떠오르게 그린다.
   3) 인트로: 처음 들어오면 약 3초 동안 남자(가슴까지) + "$tudy Hard and Party Harder." → 사라지며 첫 화면(전신 + 이름)으로. */
(function (W, D) {
  'use strict';

  var REDUCE = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DPR = Math.min(W.devicePixelRatio || 1, 2);
  var MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.hardwareConcurrency || 8) <= 4;
  var FONT = '"Bricolage Grotesque", "Pretendard Variable", system-ui, sans-serif';

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* =====================================================================
     몸 모델 — 단위는 미터, y 위 · z 앞(보는 사람 쪽). 기본 자세: 두 팔 90도(위팔 수평 · 아래팔 수직), 검지 위로.
     재질: 0 피부 · 1 양복 · 2 셔츠 · 3 넥타이 · 4 금 · 5 시계판 · 6 눈 · 7 머리카락 · 8 구두 · 9 라펠(공단)
     뼈대: 0 몸통 · 1 머리 · 2 왼팔(화면 오른쪽, 시계) · 3 오른팔 · 4 왼다리 · 5 오른다리
     ===================================================================== */
  var SK = 0, SU = 1, SH = 2, TI = 3, GO = 4, DI = 5, EY = 6, HA = 7, SO = 8, LA = 9;
  var SHOULDER = 0.205, SHOULDER_Y = 1.40, NECK = [0, 1.50, 0], HIP = [0, 0.95, 0];

  function ell(c, r, o) { var p = { t: 'e', c: c, r: r }; for (var k in o) p[k] = o[k]; return p; }
  function cap(a, b, ra, rb, o) { var p = { t: 'c', a: a, b: b, ra: ra, rb: rb }; for (var k in o) p[k] = o[k]; return p; }
  function tor(c, R, rr, axis, o) { var p = { t: 't', c: c, R: R, rr: rr, axis: axis }; for (var k in o) p[k] = o[k]; return p; }
  // 회전체(재킷 몸통): 높이 y마다 가로 rx · 앞뒤 rz 반지름의 타원 단면 — prof = [[y, rx, rz], ...] (y 오름차순)
  function lathe(prof, o) { var p = { t: 'l', prof: prof }; for (var k in o) p[k] = o[k]; return p; }
  function latheAt(pr, y) {
    var P = pr.prof, i = 0;
    if (y <= P[0][0]) return [P[0][1], P[0][2], 0, 0];
    while (i < P.length - 2 && y > P[i + 1][0]) i++;
    var a = P[i], b = P[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), dy = b[0] - a[0];
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (b[1] - a[1]) / dy, (b[2] - a[2]) / dy];
  }
  function disc(c, r, o) { var p = { t: 'd', c: c, rad: r }; for (var k in o) p[k] = o[k]; return p; }

  function buildModel() {
    var P = [];
    // 재킷 앞면: V자 셔츠 · 넥타이 · 라펠 · 행커치프
    function jacket(p) {
      if (p[2] > 0.02) {
        var y = p[1], ax = Math.abs(p[0]);
        if (y > 1.12 && y < 1.47) {
          var vw = (y - 1.12) * 0.23;
          var tw = y > 1.405 ? 0.021 : 0.014 + (1.405 - y) * 0.05;
          if (ax < tw && y < 1.445) return TI;
          if (ax < vw) return SH;
          if (ax < vw + 0.026) return LA;
        }
        if (p[0] > 0.075 && p[0] < 0.138 && y > 1.283 && y < 1.312 && p[2] > 0.06) return SH;
      }
      return SU;
    }
    var torso = { mat: jacket, bone: 0, w: 1, dens: 0.85 };
    P.push(lathe([[0.82, 0.168, 0.104], [0.9, 0.165, 0.103], [1.0, 0.158, 0.1], [1.12, 0.168, 0.106], [1.25, 0.183, 0.11],
      [1.35, 0.192, 0.106], [1.42, 0.186, 0.092], [1.46, 0.14, 0.072], [1.485, 0.06, 0.05]], torso));
    P.push(cap([-0.178, 1.41, -0.01], [0.178, 1.41, -0.01], 0.068, 0.068, {
      mat: jacket, dens: 0.85,
      bone: function (p) { return p[0] > 0 ? 2 : 3; },
      w: function (p) { return 0.25 * smooth(0.11, 0.2, Math.abs(p[0])); }
    }));
    P.push(ell([0, 0.86, 0], [0.16, 0.08, 0.098], { mat: SU, bone: 0, w: 1, dens: 0.85 }));
    P.push(ell([0, 1.085, 0.106], [0.0075, 0.0075, 0.005], { mat: GO, bone: 0, w: 1, dens: 4, overlay: true }));
    P.push(ell([0, 1.005, 0.102], [0.0075, 0.0075, 0.005], { mat: GO, bone: 0, w: 1, dens: 4, overlay: true }));

    // 목(셔츠 깃) · 머리
    P.push(cap([0, 1.44, -0.01], [0, 1.565, 0], 0.05, 0.047, {
      mat: function (p) { return p[1] < 1.478 ? SH : SK; }, bone: 1,
      w: function (p) { return smooth(1.47, 1.55, p[1]); }, dens: 1.2
    }));
    var head = { mat: SK, bone: 1, w: 1, dens: 1.2 };
    P.push(ell([0, 1.665, -0.012], [0.086, 0.104, 0.1], head));
    P.push(ell([0, 1.605, 0.028], [0.07, 0.085, 0.075], head));
    P.push(ell([0, 1.548, 0.052], [0.034, 0.028, 0.03], head));
    P.push(ell([0, 1.622, 0.1], [0.015, 0.03, 0.022], head));
    P.push(ell([0, 1.671, 0.071], [0.056, 0.011, 0.024], head));
    P.push(ell([0, 1.574, 0.083], [0.024, 0.008, 0.012], head));
    [1, -1].forEach(function (s) {
      P.push(ell([s * 0.042, 1.6, 0.062], [0.03, 0.025, 0.025], head));
      P.push(ell([s * 0.087, 1.628, -0.008], [0.013, 0.03, 0.022], head));
      P.push(ell([s * 0.031, 1.645, 0.084], [0.0105, 0.0062, 0.005], { mat: EY, bone: 1, w: 1, dens: 3, overlay: true }));
    });
    P.push(ell([0, 1.705, -0.022], [0.092, 0.082, 0.106], {
      mat: HA, bone: 1, w: 1, dens: 1.3,
      cut: function (p) { return (p[1] < 1.668 && !(p[2] < -0.03 && p[1] > 1.6)) || (p[2] > 0.05 && p[1] < 1.712); }
    }));

    // 팔(s=+1 화면 오른쪽 = 시계 찬 팔)
    [1, -1].forEach(function (s) {
      var bone = s > 0 ? 2 : 3, X = function (x) { return s * x; };
      P.push(cap([X(0.2), 1.4, 0], [X(0.49), 1.4, 0], 0.056, 0.05, {
        mat: SU, bone: bone, dens: 0.9, w: function (p) { return 0.3 + 0.7 * smooth(0, 0.08, s * p[0] - 0.2); }
      }));
      P.push(cap([X(0.49), 1.4, 0], [X(0.49), 1.575, 0], 0.05, 0.044, {
        mat: SU, bone: bone, w: 1, dens: 0.9, cut: function (p) { return p[1] > 1.575; }
      }));
      P.push(cap([X(0.49), 1.568, 0], [X(0.49), 1.594, 0], 0.0425, 0.0425, {
        mat: SH, bone: bone, w: 1, dens: 1.2, cut: function (p) { return p[1] > 1.594; }
      }));
      var hand = { mat: SK, bone: bone, w: 1, dens: 1.25 };
      P.push(cap([X(0.49), 1.585, 0], [X(0.49), 1.625, 0.004], 0.029, 0.028, hand));
      P.push(ell([X(0.49), 1.668, 0.006], [0.031, 0.047, 0.043], hand));
      P.push(ell([X(0.49), 1.706, 0.012], [0.029, 0.02, 0.037], hand));
      P.push(cap([X(0.49), 1.715, 0.03], [X(0.49), 1.8, 0.032], 0.0108, 0.0092, hand));
      P.push(cap([X(0.505), 1.652, 0.04], [X(0.488), 1.69, 0.05], 0.0115, 0.0098, hand));
      if (s > 0) {
        // 금시계: 금속 줄 + 케이스 테 + 검은 다이얼(금 바늘 · 눈금)
        var wc = [X(0.49), 1.612, 0.043];
        P.push(tor([X(0.49), 1.612, 0], 0.036, 0.0078, 'y', { mat: GO, bone: bone, w: 1, dens: 3.2 }));
        P.push(tor([wc[0], wc[1], 0.04], 0.0195, 0.0048, 'z', { mat: GO, bone: bone, w: 1, dens: 3.5, overlay: true }));
        P.push(disc(wc, 0.0195, {
          bone: bone, w: 1, dens: 5, overlay: true,
          mat: function (p) {
            var qx = p[0] - wc[0], qy = p[1] - wc[1], rr = Math.hypot(qx, qy), a = Math.atan2(qy, qx);
            if (rr > 0.0155 || rr < 0.0022) return GO;
            if (Math.abs(qx) < 0.0017 && qy > 0 && qy < 0.0095) return GO;
            if (Math.abs(qy) < 0.0015 && qx > 0 && qx < 0.0125) return GO;
            if (rr > 0.0118 && Math.abs(((a / (Math.PI / 6)) % 1 + 1) % 1 - 0.5) > 0.42) return GO;
            return DI;
          }
        }));
      } else {
        P.push(ell([X(0.49), 1.583, 0.044], [0.0062, 0.0062, 0.004], { mat: GO, bone: bone, w: 1, dens: 4, overlay: true }));
      }
    });

    // 다리 · 구두
    [1, -1].forEach(function (s) {
      var bone = s > 0 ? 4 : 5, X = function (x) { return s * x; };
      P.push(cap([X(0.092), 0.9, 0], [X(0.108), 0.1, 0], 0.074, 0.056, {
        mat: SU, bone: bone, dens: 0.85, w: function (p) { return 1 - smooth(0.8, 0.93, p[1]); }
      }));
      P.push(ell([X(0.11), 0.045, 0.045], [0.05, 0.042, 0.125], {
        mat: SO, bone: bone, w: 1, dens: 1.1, cut: function (p) { return p[1] < 0.006; }
      }));
    });
    return P;
  }

  /* ---------- 모양별: 거리(SDF) · 표면 넓이 · 표면에서 점 하나 ---------- */
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len3(a) { return Math.sqrt(dot3(a, a)); }
  function norm3(a) { var l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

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
      var t = sub3(p, pr.c);
      if (pr.axis === 'y') return Math.hypot(Math.hypot(t[0], t[2]) - pr.R, t[1]) - pr.rr;
      return Math.hypot(Math.hypot(t[0], t[1]) - pr.R, t[2]) - pr.rr;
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
      var ring = pr.R + pr.rr * Math.cos(ph2), nn;
      if (pr.axis === 'y') {
        nn = [Math.cos(ph2) * Math.cos(th), Math.sin(ph2), Math.cos(ph2) * Math.sin(th)];
        return { p: [pr.c[0] + ring * Math.cos(th), pr.c[1] + pr.rr * Math.sin(ph2), pr.c[2] + ring * Math.sin(th)], n: nn };
      }
      nn = [Math.cos(ph2) * Math.cos(th), Math.cos(ph2) * Math.sin(th), Math.sin(ph2)];
      return { p: [pr.c[0] + ring * Math.cos(th), pr.c[1] + ring * Math.sin(th), pr.c[2] + pr.rr * Math.sin(ph2)], n: nn };
    }
    if (pr.t === 'l') {
      var Q = pr.prof, y0 = Q[0][0], y1 = Q[Q.length - 1][0], mx = 0, y, L, k;
      for (k = 0; k < Q.length; k++) mx = Math.max(mx, Q[k][1] + Q[k][2]);
      do { y = y0 + R() * (y1 - y0); L = latheAt(pr, y); } while (R() * mx * 1.6 > (L[0] + L[1]) * Math.hypot(1, (L[2] + L[3]) / 2));
      var ang = R() * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
      var px = L[0] * ca, pz = L[1] * sa;
      var nx = ca / L[0], nz = sa / L[1], ny = -(ca * ca * L[2] / L[0] + sa * sa * L[3] / L[1]);
      return { p: [px, y, pz], n: norm3([nx, ny, nz]) };
    }
    var rd = pr.rad * Math.sqrt(R()), an = R() * Math.PI * 2;
    return { p: [pr.c[0] + rd * Math.cos(an), pr.c[1] + rd * Math.sin(an), pr.c[2] + (R() - 0.5) * 0.002], n: [0, 0, 1] };
  }
  function bsphere(pr) {
    if (pr.t === 'e') return { c: pr.c, r: Math.max(pr.r[0], pr.r[1], pr.r[2]) + 0.01 };
    if (pr.t === 'c') return { c: [(pr.a[0] + pr.b[0]) / 2, (pr.a[1] + pr.b[1]) / 2, (pr.a[2] + pr.b[2]) / 2], r: len3(sub3(pr.b, pr.a)) / 2 + Math.max(pr.ra, pr.rb) + 0.01 };
    if (pr.t === 't') return { c: pr.c, r: pr.R + pr.rr + 0.01 };
    if (pr.t === 'l') { var Q = pr.prof, a = Q[0][0], b = Q[Q.length - 1][0], m = 0; Q.forEach(function (q) { m = Math.max(m, q[1], q[2]); }); return { c: [0, (a + b) / 2, 0], r: Math.hypot((b - a) / 2, m) + 0.01 }; }
    return { c: pr.c, r: pr.rad + 0.01 };
  }

  /* 몸 표면 점 구름 — 한 점 = [위치3 · 법선3 · (뼈, 무게, 재질, 난수) · 흩어질 방향3] = 13개 숫자 */
  var STRIDE = 13, CACHE = null;
  function buildCloud(N) {
    if (CACHE && CACHE.N === N) return CACHE;
    var R = rng(20261210), P = buildModel(), i, j;
    var tot = 0;
    P.forEach(function (pr) { pr.A = area(pr) * (pr.dens || 1); pr.B = bsphere(pr); tot += pr.A; });
    var out = new Float32Array(Math.ceil(N * 1.25) * STRIDE), n = 0;
    for (i = 0; i < P.length; i++) {
      var pr = P[i], want = Math.round(N * 1.55 * pr.A / tot);
      for (var k = 0; k < want; k++) {
        var s = sample(pr, R), p = s.p, ok = true;
        if (pr.cut && pr.cut(p)) continue;
        if (!pr.overlay) {
          for (j = 0; j < P.length && ok; j++) {
            var q = P[j];
            if (j === i || q.overlay || q.t === 'd') continue;
            var dx = p[0] - q.B.c[0], dy = p[1] - q.B.c[1], dz = p[2] - q.B.c[2];
            if (dx * dx + dy * dy + dz * dz > q.B.r * q.B.r) continue;
            if (q.cut && q.cut(p)) continue;
            if (sdf(q, p) < -0.0025) ok = false;
          }
        }
        if (!ok || n * STRIDE >= out.length) continue;
        var bone = typeof pr.bone === 'function' ? pr.bone(p) : pr.bone;
        var w = typeof pr.w === 'function' ? pr.w(p) : pr.w;
        var mat = typeof pr.mat === 'function' ? pr.mat(p, s.n) : pr.mat;
        var dir = randDir(R), o = n * STRIDE;
        out[o] = p[0]; out[o + 1] = p[1]; out[o + 2] = p[2];
        out[o + 3] = s.n[0]; out[o + 4] = s.n[1]; out[o + 5] = s.n[2];
        out[o + 6] = bone; out[o + 7] = w; out[o + 8] = mat; out[o + 9] = R();
        out[o + 10] = dir[0]; out[o + 11] = dir[1]; out[o + 12] = dir[2];
        n++;
      }
    }
    CACHE = { N: N, data: out.subarray(0, n * STRIDE), count: n };
    return CACHE;
  }

  /* ---------- 4x4 행렬(열 우선) ---------- */
  function mI() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function mMul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function mT(x, y, z) { var m = mI(); m[12] = x; m[13] = y; m[14] = z; return m; }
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
    'uniform mat4 uM[6]; uniform mat4 uView; uniform mat4 uProj;\n' +
    'uniform float uTime, uSize, uDpr, uAsm, uShift, uAspect, uMouseAmt, uRef, uPass, uCut;\n' +
    'uniform vec2 uMouse;\n' +
    'out vec3 vCol; out float vA;\n' +
    'void main(){\n' +
    '  int bone = int(aInfo.x + .5); float w = aInfo.y; int mat = int(aInfo.z + .5); float rnd = aInfo.w;\n' +
    '  if (uPass > .5 && fract(rnd * 7.31) > .3) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vCol = vec3(0.); vA = 0.; return; }\n' +
    '  mat4 B = uM[0]; mat4 X = uM[bone];\n' +
    '  vec4 p = mix(B * vec4(aPos, 1.), X * vec4(aPos, 1.), w);\n' +
    '  vec3 n = normalize(mix(mat3(B) * aNrm, mat3(X) * aNrm, w));\n' +
    '  p.xyz += n * sin(uTime * 1.7 + rnd * 40.) * .0014;\n' +
    '  float k = clamp(uAsm * 1.6 - rnd * .6, 0., 1.); k = k * k * (3. - 2. * k);\n' +
    '  p.xyz += (aDir + vec3(0., .25, 0.)) * (1. - k) * (.3 + rnd * .75);\n' +
    '  vec4 vp = uView * p; vec3 vn = normalize(mat3(uView) * n); vec3 V = normalize(-vp.xyz);\n' +
    '  vec4 cp = uProj * vp;\n' +
    '  vec2 ndc = cp.xy / cp.w; vec2 d = (ndc + vec2(uShift, 0.) - uMouse) * vec2(uAspect, 1.);\n' +
    '  float f = uMouseAmt * exp(-dot(d, d) / .018);\n' +
    '  cp.xy += normalize(d + aDir.xy * .8 + 1e-4) * f * .11 * cp.w;\n' +
    '  cp.x += uShift * cp.w;\n' +
    '  gl_Position = cp;\n' +
    '  float big = (mat == 4 || mat == 6) ? 1.35 : (mat == 2 ? 1.12 : 1.);\n' +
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
    '  else if (mat == 6) c = vec3(.7, .95, 1.) * 1.1;\n' +
    '  else if (mat == 7) c = vec3(.05, .03, .16) + d1 * vec3(.2, .18, .55) + d2 * vec3(.45, .15, .55) + rim * iri * .5;\n' +
    '  else if (mat == 8) c = vec3(.01, .01, .02) + sp * vec3(.7, .8, 1.) * 1.5 + rim * iri * .4;\n' +
    '  else c = vec3(.03, .035, .08) + d1 * vec3(.12, .18, .36) + d2 * vec3(.2, .12, .34) + rim * vec3(.35, .45, 1.) * .8 + sp * vec3(.6, .7, 1.);\n' +
    '  float scan = .86 + .14 * sin(p.y * 80. - uTime * 2.2);\n' +
    '  vCol = c * scan * (.85 + .3 * rnd);\n' +
    '  vA = (.2 + .8 * k) * (uPass > .5 ? .055 : 1.) * smoothstep(uCut - .16, uCut + .04, p.y);\n' +
    '}';
  var FS = '#version 300 es\nprecision highp float;\nin vec3 vCol; in float vA; uniform float uBright, uPass, uOcc; out vec4 o;\n' +
    'void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.; if (r > 1.) discard;\n' +
    '  if (uPass > .5) { float s = exp(-r * 3.5) * (1. - r); o = vec4(vCol * s * uBright * vA, s * uOcc * vA * 18.); return; }\n' +
    '  float a = 1. - r * r;\n' +
    '  float g = a * uBright * vA; o = vec4(vCol * g, min(g, 1.) * .6); }';

  /* =====================================================================
     GaFigure.create(canvas, { frame: 'bust' | 'full', shift, interactive })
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
    var cloud = buildCloud(MOBILE ? 80000 : 150000), GLOW = opts.glow !== false;
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, cloud.data, gl.STATIC_DRAW);
    var S4 = STRIDE * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S4, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S4, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, S4, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, S4, 40);
    var U = {};
    ['uM', 'uView', 'uProj', 'uTime', 'uSize', 'uDpr', 'uAsm', 'uShift', 'uAspect', 'uMouseAmt', 'uMouse', 'uBright', 'uRef', 'uPass', 'uOcc', 'uCut'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });

    var FR = {
      bust: { cy: 1.5, h: 1.0, w: 1.42, wN: 1.28, size: 2.3, bright: 1.1, cut: 1.12 },
      full: { cy: 1.03, h: 2.35, w: 1.36, size: 1.75, bright: 1.15 }
    };
    var fr = opts.fr || FR[opts.frame] || FR.full, shift = opts.shift || 0;
    var asm = 0, asmFrom = 0, asmTo = 0, asmT0 = 0, asmDur = 1;
    var mouse = { x: 9, y: 9, tx: 9, ty: 9, amt: 0, last: 0 };
    var running = false, raf = 0, t0 = performance.now(), visible = true, mats = new Float32Array(96), W_ = 0, H_ = 0;

    function resize() {
      var w = Math.max(1, Math.round(canvas.clientWidth * DPR)), h = Math.max(1, Math.round(canvas.clientHeight * DPR));
      if (w !== W_ || h !== H_) { W_ = canvas.width = w; H_ = canvas.height = h; }
    }
    function pose(t) {
      // 112 BPM, 두 박에 한 번 왼팔 · 오른팔이 번갈아 위아래로(팔꿈치는 90도 그대로)
      var om = Math.PI * 2 * (112 / 60) / 2, s = Math.sin(om * t), sh2 = (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), 0.6);
      if (REDUCE) { s = 0; sh2 = 0; }
      var thL = 0.06 + 0.3 * sh2, thR = 0.06 - 0.3 * sh2;
      var bob = REDUCE ? 0 : -0.014 * (0.5 - 0.5 * Math.cos(2 * om * t));
      var body = mMul(mT(0, bob, 0), about(HIP, mRz(0.035 * sh2)));
      var head = mMul(body, about(NECK, mMul(mRz(-0.05 * sh2), mRx(REDUCE ? 0 : 0.03 * Math.sin(2 * om * t)))));
      var armL = mMul(body, about([SHOULDER, SHOULDER_Y, 0], mRz(thL)));
      var armR = mMul(body, about([-SHOULDER, SHOULDER_Y, 0], mRz(-thR)));
      var M = [body, head, armL, armR, mI(), mI()];
      for (var i = 0; i < 6; i++) for (var k = 0; k < 16; k++) mats[i * 16 + k] = M[i][k];
    }
    function frame(now) {
      raf = running ? requestAnimationFrame(frame) : 0;
      if (!visible || D.hidden) return;
      resize();
      var t = opts.fixedT != null ? opts.fixedT : (now - t0) / 1000;
      if (asmT0) { var e = clamp((now - asmT0) / (asmDur * 1000), 0, 1); asm = asmFrom + (asmTo - asmFrom) * (e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2); }
      mouse.x += (mouse.tx - mouse.x) * 0.18; mouse.y += (mouse.ty - mouse.y) * 0.18;
      mouse.amt *= 0.94;
      var asp = W_ / H_, fov = 26 * Math.PI / 180, th = Math.tan(fov / 2), sx = typeof shift === 'function' ? shift() : shift;
      var dist = Math.max(fr.h / 2 / th, (asp < 0.8 && fr.wN ? fr.wN : fr.w) / 2 / (th * asp)) + 0.25;
      var yaw = opts.fixedYaw != null ? opts.fixedYaw : (REDUCE ? 0.18 : 0.26 * Math.sin(t * 0.33)) + (opts.interactive && mouse.tx < 5 ? clamp(mouse.x - sx, -1.5, 1.5) * 0.18 : 0);
      var view = mMul(mT(0, -fr.cy, -dist), mRy(yaw));
      pose(t);
      gl.viewport(0, 0, W_, H_);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniformMatrix4fv(U.uM, false, mats);
      gl.uniformMatrix4fv(U.uView, false, new Float32Array(view));
      gl.uniformMatrix4fv(U.uProj, false, new Float32Array(mPersp(fov, asp, 0.1, 30)));
      gl.uniform1f(U.uTime, t); gl.uniform1f(U.uSize, fr.size); gl.uniform1f(U.uDpr, DPR); gl.uniform1f(U.uRef, dist);
      gl.uniform1f(U.uAsm, asm); gl.uniform1f(U.uShift, sx);
      gl.uniform1f(U.uAspect, asp); gl.uniform1f(U.uMouseAmt, mouse.amt); gl.uniform2f(U.uMouse, mouse.x, mouse.y);
      gl.uniform1f(U.uCut, fr.cut || -9);
      gl.uniform1f(U.uBright, fr.bright); gl.uniform1f(U.uOcc, opts.occlude == null ? 0.3 : opts.occlude);
      if (GLOW) { gl.uniform1f(U.uPass, 1); gl.drawArrays(gl.POINTS, 0, cloud.count); }
      gl.uniform1f(U.uPass, 0); gl.drawArrays(gl.POINTS, 0, cloud.count);
    }
    var api = {
      count: cloud.count,
      start: function () { if (!running) { running = true; raf = requestAnimationFrame(frame); } return api; },
      stop: function () { running = false; cancelAnimationFrame(raf); return api; },
      assemble: function (to, dur) { asmFrom = asm; asmTo = to; asmDur = dur || 1; asmT0 = performance.now(); if (REDUCE) { asm = to; asmT0 = 0; } return api; },
      setVisible: function (v) { visible = v; },
      pointer: function (nx, ny) {
        var now = performance.now(), sp = mouse.tx < 5 ? Math.hypot(nx - mouse.tx, ny - mouse.ty) / Math.max(1, now - mouse.last) * 16 : 0;
        if (mouse.tx >= 5) { mouse.x = nx; mouse.y = ny; }
        mouse.tx = nx; mouse.ty = ny; mouse.last = now;
        if (opts.interactive && !REDUCE) mouse.amt = Math.min(1, mouse.amt + sp * 6 + 0.04);
      },
      leave: function () { mouse.tx = 9; mouse.ty = 9; },
      destroy: function () {
        api.stop();
        try { gl.deleteBuffer(buf); gl.deleteProgram(prog); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { /* 무시 */ }
      }
    };
    return api;
  }

  /* =====================================================================
     GaDots.make(canvas, text, { size, color, weight, delay, spread }) — LED 도트 글씨(아래에서 위로 떠오름)
     ===================================================================== */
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

  W.GaFigure = { create: createFigure, supported: function () { try { return !!D.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } } };
  W.GaDots = { make: makeDots, animate: animateDots, fontsReady: fontsReady };

  /* =====================================================================
     인트로(약 3초) → 첫 화면
     ===================================================================== */
  var HTML = D.documentElement;
  var listeners = [], exitedAll = false;
  W.GaIntro = { onExit: function (fn) { if (exitedAll) setTimeout(fn, 0); else listeners.push(fn); } };
  function fireExit() { exitedAll = true; var l = listeners.slice(); listeners = []; l.forEach(function (f) { try { f(); } catch (e) { /* 무시 */ } }); }

  function runIntro() {
    var el = D.querySelector('.intro');
    if (!el || !HTML.classList.contains('intro-on')) { fireExit(); return; }
    var fig = null, exited = false, start = performance.now();
    el.classList.add('run');
    try { fig = createFigure(el.querySelector('.intro-fig'), { frame: 'bust' }); } catch (e) { fig = null; }
    if (fig) fig.start().assemble(1, 0.9);
    var words = [];
    fontsReady(600).then(function () {
      if (exited) return;
      // 첫 줄("$tudy Hard and")이 글자 크기의 약 7배 폭 → 화면 폭의 90% 안에 들어가게
      var vw = Math.min(innerWidth, 1600), size = clamp(Math.min(vw * (vw < 700 ? 0.15 : 0.084), (vw * 0.9 - 30) / 7.1), 30, 132);
      var delay0 = Math.max(0, 0.35 - (performance.now() - start) / 1000);
      el.querySelectorAll('canvas[data-word]').forEach(function (c) {
        var solid = c.hasAttribute('data-solid');
        words.push(makeDots(c, c.getAttribute('data-word'), {
          size: solid ? size * 0.74 : size, pitch: size / 10.5, color: c.getAttribute('data-color') || '#fff',
          font: solid ? 'italic 400 {size}px "Instrument Serif", Georgia, serif' : null, solid: solid,
          delay: delay0 + parseFloat(c.getAttribute('data-delay') || 0), spread: 0.42, jitter: 0.18, dur: 0.5
        }));
      });
      // 크기가 다른 "and"도 같은 줄 기준선에 맞춘다
      var base = Math.max.apply(null, words.map(function (w) { return w.base; }));
      words.forEach(function (w) { w.canvas.style.marginBottom = (base - w.base) + 'px'; });
      el.classList.add('words-on');
      animateDots(words);
    });
    function exit() {
      if (exited) return; exited = true;
      el.classList.add('out');
      if (fig) fig.assemble(0, 0.8);
      HTML.classList.remove('intro-on');
      fireExit();
      setTimeout(function () { if (fig) fig.destroy(); el.remove(); }, 900);
    }
    setTimeout(exit, 2700);
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) { el.addEventListener(ev, exit, { passive: true }); });
    D.addEventListener('keydown', function k() { D.removeEventListener('keydown', k); exit(); });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', runIntro); else runIntro();
})(window, document);
