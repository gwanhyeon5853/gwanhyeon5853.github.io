/* ============================================================
   PilotAi · 움직임과 그래픽
   섹션마다 다르게 반응합니다.
   - 히어로: 제목·폰이 스크롤에 따라 다르게 움직이고, 노선 캔버스가 마우스에 반응
   - 전광판 띠: 스크롤 속도에 따라 빨라지고 기울어짐
   - 문제: 흩어진 선 조각이 스크롤에 따라 큐브로 조립되고, 두 개의 하루 타임라인이 그려짐
   - 설정: 여섯 가지 항목이 차례로 켜지고, 마우스를 따라 빛이 움직임
   - 계획: 진행선이 채워지며 카드가 차례로 켜짐
   - 도형(ring/dot/cross/arc/plus): 스크롤 깊이에 따라 떠다니고 마우스를 피함
   ============================================================ */
(() => {
  "use strict";
  const PA = (window.PA = window.PA || {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  const mouse = (PA.mouse = { x: -9999, y: -9999, nx: 0, ny: 0 });
  addEventListener("pointermove", (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.nx = e.clientX / innerWidth - 0.5; mouse.ny = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  /* ---------------- 공통 캔버스 도우미 ---------------- */
  function fitCanvas(cv) {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.floor(r.width * dpr)); cv.height = Math.max(1, Math.floor(r.height * dpr));
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, W: r.width, H: r.height };
  }
  const watchVisible = (el, cb) => new IntersectionObserver((es) => cb(es[0].isIntersecting), { rootMargin: "80px" }).observe(el);

  /* ---------------- 히어로: 노선 캔버스 ---------------- */
  function routes() {
    const cv = $("#routes"); if (!cv) return;
    let c = fitCanvas(cv), lines = [], buses = [], visible = true, mx = -999, my = -999, over = false;
    const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    function build() {
      const r = rand(7); lines = []; buses = [];
      const count = c.W < 640 ? 5 : 8;
      for (let i = 0; i < count; i++) {
        const pts = []; let x = -40, y = (c.H * (i + 0.5)) / count + (r() - 0.5) * 80; const step = c.W / 7;
        while (x < c.W + 60) { pts.push({ x, y }); x += step * (0.6 + r() * 0.7); y += (r() - 0.5) * 150; y = clamp(y, 40, c.H - 40); }
        let len = 0; const seg = [];
        for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y); seg.push(d); len += d; }
        lines.push({ pts, seg, len }); buses.push({ line: i, t: r(), v: 0.00005 + r() * 0.00009 });
      }
    }
    const at = (l, t) => {
      let d = t * l.len;
      for (let k = 0; k < l.seg.length; k++) {
        if (d <= l.seg[k]) { const a = l.pts[k], b = l.pts[k + 1], u = d / l.seg[k]; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
        d -= l.seg[k];
      }
      return l.pts[l.pts.length - 1];
    };
    function draw(dt) {
      const { ctx, W, H } = c; ctx.clearRect(0, 0, W, H); const R = 170;
      lines.forEach((l) => {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath(); l.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.strokeStyle = "rgba(242,241,236,0.10)"; ctx.lineWidth = 2; ctx.stroke();
        l.pts.forEach((p) => {
          const d = Math.hypot(p.x - mx, p.y - my), near = over ? Math.max(0, 1 - d / R) : 0;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3 + near * 6, 0, 7);
          ctx.fillStyle = near > 0.02 ? `rgba(255,122,26,${0.35 + near * 0.65})` : "rgba(242,241,236,0.28)"; ctx.fill();
          if (near > 0.35) { ctx.beginPath(); ctx.arc(p.x, p.y, 8 + near * 22, 0, 7); ctx.strokeStyle = `rgba(255,122,26,${near * 0.5})`; ctx.lineWidth = 1; ctx.stroke(); }
        });
      });
      buses.forEach((b) => {
        b.t += b.v * dt; if (b.t > 1) b.t = 0;
        const p = at(lines[b.line], b.t), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 26);
        g.addColorStop(0, "rgba(255,122,26,.55)"); g.addColorStop(1, "rgba(255,122,26,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, 7); ctx.fill();
        ctx.fillStyle = "#ff7a1a"; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, 7); ctx.fill();
      });
      if (over) {
        const g = ctx.createRadialGradient(mx, my, 0, mx, my, R);
        g.addColorStop(0, "rgba(255,122,26,.14)"); g.addColorStop(1, "rgba(255,122,26,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.fill();
      }
    }
    const host = cv.parentElement;
    const move = (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; over = true; };
    host.addEventListener("pointermove", move); host.addEventListener("pointerdown", move);
    host.addEventListener("pointerleave", () => (over = false));
    host.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") over = false; });
    watchVisible(host, (v) => (visible = v));
    addEventListener("resize", () => { c = fitCanvas(cv); build(); draw(0); });
    build(); draw(0);
    let last = performance.now();
    (function frame(now) { requestAnimationFrame(frame); const dt = Math.min(now - last, 50); last = now; if (visible && !reduce) draw(dt); })(last);
  }

  /* ---------------- 문제: 흩어진 조각이 큐브로 조립되는 그래픽 ---------------- */
  // 2x2x2 격자 큐브의 모서리 54개가 사방에 흩어져 있다가, 스크롤하면 하나씩 날아와 조립됨.
  // 가까운 선은 흰색, 먼 선은 파란색. 마우스로 큐브를 돌리고, 마우스 근처 선은 살짝 밀려남.
  function tangle() {
    const cv = $("#tangleCv"); if (!cv) return;
    let c = fitCanvas(cv), visible = false, mx = -999, my = -999, over = false;
    const rnd = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const G = [-1, 0, 1], segs = [];
    const add = (a, b) => {
      const sc = () => { const r = 2.4 + rnd() * 2.6, th = rnd() * 6.283, ph = Math.acos(2 * rnd() - 1); return [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)]; };
      segs.push({ a, b, sa: sc(), sb: sc(), d: 0.35 * rnd() + 0.3 * ((a[1] + b[1]) / 4 + 0.5) });
    };
    for (const x of G) for (const y of G) for (const z of G) {
      if (x < 1) add([x, y, z], [x + 1, y, z]);
      if (y < 1) add([x, y, z], [x, y + 1, z]);
      if (z < 1) add([x, y, z], [x, y, z + 1]);
    }
    const dots = [[-1, 1, 1], [1, 1, -1], [-1, -1, -1]];
    const ease = (t) => 1 - Math.pow(1 - t, 3), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    const rot = { yaw: 0.6, pitch: -0.42 };
    function draw(time, u) {
      const { ctx, W, H } = c; ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2, D = 8, F = H * 0.29 * D;
      const ty = 0.6 + time * 0.00016 + (over ? (mx / W - 0.5) * 1.1 : 0), tp = -0.42 + (over ? (my / H - 0.5) * 0.6 : 0);
      rot.yaw = lerp(rot.yaw, ty, 0.05); rot.pitch = lerp(rot.pitch, tp, 0.05);
      const cyw = Math.cos(rot.yaw), syw = Math.sin(rot.yaw), cp = Math.cos(rot.pitch), sp = Math.sin(rot.pitch);
      const proj = (p) => {
        const x1 = p[0] * cyw + p[2] * syw, z1 = -p[0] * syw + p[2] * cyw;
        const y2 = p[1] * cp - z1 * sp, z2 = p[1] * sp + z1 * cp, k = F / (D - z2);
        let X = cx + x1 * k, Y = cy - y2 * k;
        if (over) { const dx = X - mx, dy = Y - my, d = Math.hypot(dx, dy); if (d < 120 && d > 0.1) { const f = Math.pow(1 - d / 120, 2) * 34; X += (dx / d) * f; Y += (dy / d) * f; } }
        return [X, Y, z2];
      };
      ctx.lineCap = "round";
      const items = segs.map((s) => {
        const e = ease(clamp((u * 1.5 - s.d) / 0.6));
        const A = proj([lerp(s.sa[0], s.a[0], e), lerp(s.sa[1], s.a[1], e), lerp(s.sa[2], s.a[2], e)]);
        const B = proj([lerp(s.sb[0], s.b[0], e), lerp(s.sb[1], s.b[1], e), lerp(s.sb[2], s.b[2], e)]);
        return { A, B, z: (A[2] + B[2]) / 2, e };
      }).sort((p, q) => p.z - q.z);
      items.forEach(({ A, B, z, e }) => {
        const t = clamp((z + 1.9) / 3.8), mix = 0.25 + 0.75 * e;     // 조립 전에는 조금 흐리게
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]);
        ctx.strokeStyle = `rgba(${Math.round(42 + 213 * t)},${Math.round(95 + 160 * t)},${Math.round(196 + 59 * t)},${(0.62 + 0.38 * t) * mix})`;
        ctx.lineWidth = 1.3 + t * 1.5; ctx.stroke();
      });
      const da = sm(0.72, 0.92, u);
      if (da > 0.01) dots.forEach((p) => {
        const [X, Y] = proj(p), r = 5.5 * da;
        const g = ctx.createRadialGradient(X, Y, 0, X, Y, r * 4); g.addColorStop(0, `rgba(255,122,26,${0.5 * da})`); g.addColorStop(1, "rgba(255,122,26,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, r * 4, 0, 7); ctx.fill();
        ctx.fillStyle = "#ff7a1a"; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill();
      });
    }
    const host = cv.parentElement;
    host.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; over = true; });
    host.addEventListener("pointerleave", () => (over = false));
    watchVisible(host, (v) => (visible = v));
    addEventListener("resize", () => (c = fitCanvas(cv)));
    if (reduce) { draw(0, 1); return; }
    (function frame(now) {
      requestAnimationFrame(frame); if (!visible) return;
      const r = host.getBoundingClientRect(), vh = innerHeight;
      draw(now, clamp((vh * 0.95 - r.top) / (vh * 0.7)));
    })(performance.now());
  }

  /* ---------------- 입장 화면 배경 ---------------- */
  function gateCanvas() {
    const cv = $("#gateCv"); if (!cv) return;
    let c = fitCanvas(cv), running = true;
    addEventListener("resize", () => (c = fitCanvas(cv)));
    (function frame(t) {
      if (!running || !document.body.contains(cv)) return;
      requestAnimationFrame(frame);
      const { ctx, W, H } = c; ctx.clearRect(0, 0, W, H);
      const lines = 26;
      for (let i = 0; i < lines; i++) {
        const k = i / (lines - 1); ctx.beginPath();
        for (let x = 0; x <= W; x += 14) {
          const nx = x / W;
          let y = H * (0.18 + k * 0.64) + Math.sin(nx * 5 + t * 0.0004 + k * 3) * (24 + k * 30) + Math.sin(nx * 11 - t * 0.0006 + k * 7) * 10;
          const dx = x - mouse.x, dy = y - mouse.y, d = Math.hypot(dx, dy);
          if (d < 160) y += (dy / (d || 1)) * Math.pow(1 - d / 160, 2) * 44;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = i === 11 ? "rgba(255,122,26,.9)" : `rgba(242,241,236,${0.05 + k * 0.1})`; ctx.lineWidth = i === 11 ? 1.6 : 1; ctx.stroke();
      }
    })(0);
    PA.stopGateCanvas = () => (running = false);
  }

  /* ---------------- 전광판 띠: 스크롤 속도에 반응 ---------------- */
  const ticker = { x: 0, setW: 1, vel: 0, lastY: scrollY };
  function buildTicker() {
    const track = $("#tickerTrack"); if (!track) return;
    $$(".tk-set.clone", track).forEach((n) => n.remove());
    const base = $(".tk-set", track); if (!base) return;
    ticker.setW = base.getBoundingClientRect().width || 1;
    const need = Math.ceil((innerWidth * 2) / ticker.setW) + 1;
    for (let i = 0; i < need; i++) { const cl = base.cloneNode(true); cl.classList.add("clone"); track.appendChild(cl); }
  }

  /* ---------------- 장식 도형: 스크롤 깊이 + 마우스 피하기 ---------------- */
  const shapes = [];
  function collectShapes() {
    $$(".fx").forEach((el) => {
      if (shapes.some((s) => s.el === el)) return;
      shapes.push({ el, host: el.closest("[data-p]") || el.parentElement, depth: +el.dataset.depth || 0.6, ox: 0, oy: 0, rot: 0 });
    });
  }

  /* ---------------- 메인 루프 ---------------- */
  const sections = [];
  function collectSections() { $$("[data-p]").forEach((el) => sections.push({ el, visible: true })); }
  let vis = new Map();
  function observeSections() {
    const io = new IntersectionObserver((es) => es.forEach((e) => vis.set(e.target, e.isIntersecting)), { rootMargin: "20% 0px 20% 0px" });
    sections.forEach((s) => io.observe(s.el));
  }

  const six = () => $$("#six li");
  const roadItems = () => $$("#road .road-item");
  const laneEls = () => $$(".duo .lane-line");
  const heroCopy = () => $("#heroCopy");
  const heroPhone = () => $("#heroPhone");

  function frame(now) {
    requestAnimationFrame(frame);
    const vh = innerHeight, sy = scrollY;
    const dy = sy - ticker.lastY; ticker.lastY = sy;
    ticker.vel = lerp(ticker.vel, dy, 0.12);

    // 진행도: 각 섹션
    sections.forEach((s) => {
      if (vis.has(s.el) && !vis.get(s.el)) return;
      const r = s.el.getBoundingClientRect();
      s.el.style.setProperty("--p", clamp((vh - r.top) / (vh + r.height)).toFixed(4));
      s.el.style.setProperty("--e", clamp((vh - r.top) / (vh * 0.85)).toFixed(4));
    });

    // 히어로: 제목은 천천히 밀리며 사라지고, 폰은 반대로 움직이며 작아짐
    if (sy < vh * 1.3 && !reduce) {
      const k = clamp(sy / vh);
      const hc = heroCopy(), hp = heroPhone();
      if (hc) { hc.style.translate = `0 ${sy * 0.22}px`; hc.style.opacity = String(1 - k * 0.9); }
      if (hp) { hp.style.translate = `0 ${sy * -0.1}px`; hp.style.scale = String(1 - k * 0.1); }
    }

    // 전광판 띠
    const track = $("#tickerTrack");
    if (track && !reduce) {
      ticker.x -= (0.7 + Math.min(Math.abs(ticker.vel), 40) * 0.45);
      if (ticker.x <= -ticker.setW) ticker.x += ticker.setW;
      track.style.transform = `translate3d(${ticker.x}px,0,0) skewX(${clamp(-ticker.vel * 0.22, -9, 9)}deg)`;
    }

    // 문제: 두 개의 하루가 그려짐
    const duo = $(".duo");
    if (duo) {
      const r = duo.getBoundingClientRect();
      const draw = clamp((vh * 0.82 - r.top) / (r.height * 0.85));
      duo.style.setProperty("--draw", draw.toFixed(3));
      laneEls().forEach((ol) => {
        const lis = [...ol.children];
        lis.forEach((li, i) => li.classList.toggle("lit", draw >= (i / lis.length) * 0.92 + 0.04));
      });
    }

    // 설정: 여섯 가지 항목이 차례로 켜짐
    const sx = $("#six");
    if (sx) {
      const r = sx.getBoundingClientRect(); const d = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.2));
      six().forEach((li, i) => li.classList.toggle("lit", d >= i / 6 + 0.02));
      const endEl = $(".six-end"); if (endEl) endEl.classList.toggle("lit", d > 0.9);
    }

    // 계획: 진행선이 채워짐
    const rd = $("#road");
    if (rd) {
      const r = rd.getBoundingClientRect(); const d = clamp((vh * 0.9 - r.top) / (r.height + vh * 0.35));
      const fill = $("#roadFill"); if (fill) fill.style.width = (d * 100).toFixed(1) + "%";
      roadItems().forEach((it, i) => it.classList.toggle("lit", d >= (i / roadItems().length) * 0.9 + 0.08));
    }

    // 도형
    shapes.forEach((s) => {
      if (vis.has(s.host) && !vis.get(s.host)) return;
      const hr = s.host.getBoundingClientRect(); const p = clamp((vh - hr.top) / (vh + hr.height));
      let tx = mouse.nx * s.depth * -34, ty = (0.5 - p) * s.depth * 260;
      if (fine && !reduce) {
        const r = s.el.getBoundingClientRect();
        const cxm = r.left + r.width / 2 - s.ox, cym = r.top + r.height / 2 - s.oy;
        const dx = cxm - mouse.x, dyy = cym - mouse.y, d = Math.hypot(dx, dyy);
        if (d < 190 && d > 1) { const push = Math.pow(1 - d / 190, 2) * 70 * (0.6 + s.depth * 0.4); tx += (dx / d) * push; ty += (dyy / d) * push; }
      }
      s.ox = lerp(s.ox, tx, 0.09); s.oy = lerp(s.oy, ty, 0.09);
      s.rot = lerp(s.rot, p * 140 * s.depth, 0.06);
      s.el.style.translate = `${s.ox.toFixed(1)}px ${s.oy.toFixed(1)}px`;
      s.el.style.rotate = `${s.rot.toFixed(1)}deg`;
    });
  }

  /* ---------------- 카드 빛·기울기, 설정 섹션의 빛 ---------------- */
  function pointerFx() {
    if (!fine || reduce) return;
    document.addEventListener("pointermove", (e) => {
      const spot = e.target.closest && e.target.closest(".spot");
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", (e.clientX - r.left) + "px"); spot.style.setProperty("--my", (e.clientY - r.top) + "px");
        if (spot.classList.contains("b")) {
          const rx = ((e.clientY - r.top) / r.height - 0.5) * -6, ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
          spot.style.setProperty("--rx", rx.toFixed(2) + "deg"); spot.style.setProperty("--ry", ry.toFixed(2) + "deg");
        }
      }
      const glow = $("#demoGlow"), demo = $("#demo");
      if (glow && demo) {
        const r = demo.getBoundingClientRect();
        if (e.clientY > r.top && e.clientY < r.bottom) glow.style.transform = `translate(${e.clientX - 260}px, ${e.clientY - r.top - 260}px)`;
      }
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      const b = e.target.closest && e.target.closest(".spot.b");
      if (b && !b.contains(e.relatedTarget)) { b.style.setProperty("--rx", "0deg"); b.style.setProperty("--ry", "0deg"); }
    });
  }

  PA.fx = {
    init() {
      collectSections(); observeSections(); collectShapes();
      routes(); tangle(); gateCanvas(); pointerFx(); buildTicker();
      document.addEventListener("pa:lang", () => requestAnimationFrame(buildTicker));
      addEventListener("resize", buildTicker);
      requestAnimationFrame(frame);
    },
  };
})();
