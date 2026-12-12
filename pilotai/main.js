(() => {
  "use strict";
  const PA = window.PA;

  /* ============ 설정 ============
     문의 메일 주소와, (선택) 서버로 직접 받는 주소입니다.
     CONTACT_ENDPOINT 에 폼 서비스(예: Formspree) 주소를 넣으면, 메일 앱을 열지 않고
     이 페이지에서 바로 전송됩니다. 비워 두면 메일 앱이 열리고 내용이 미리 채워집니다. */
  const CONTACT_EMAIL = "gwanhyeon5853@gmail.com";
  const CONTACT_ENDPOINT = "";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const pad = (n) => String(n).padStart(2, "0");
  const t = (k, v) => PA.t(k, v);
  const ui = PA.audio.ui;

  /* ---------------- 토스트 ---------------- */
  const toastEl = $("#toast"); let toastTimer = 0;
  function toast(msg) {
    // 문의 창(최상위 레이어)이 열려 있으면 토스트도 그 안으로 옮겨서 가려지지 않게 함
    const dlg = $("#contact"), host = dlg && dlg.open ? dlg : document.body;
    if (toastEl.parentElement !== host) host.appendChild(toastEl);
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }

  /* ---------------- 폰 화면 ---------------- */
  const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const notif = (show) => `<div class="lk-notif${show ? " show" : ""}" data-notif><div class="n-head"><i class="brand-mark" aria-hidden="true"></i>PILOTAI<em>${t("n.now")}</em></div><b>${t("n.title")}</b><span>${t("n.body")}</span></div>`;
  const SCREENS = {
    lock: () => `<div class="scr scr-lock"><p class="lk-date">${t("lock.date")}</p><p class="lk-time" data-lock-time>07:44</p>${notif(false)}<p class="lk-next" data-lock-next>${t("lock.next")}</p><i class="lk-home"></i></div>`,
    alert: () => `<div class="scr scr-lock"><p class="lk-date">${t("lock.date")}</p><p class="lk-time">07:52</p>${notif(true)}<p class="lk-next">${t("lock.go")}</p><i class="lk-home"></i></div>`,
    addr: () => `<div class="scr"><div class="app-bar"><b>${t("a.title")}</b></div>
      <div class="inp">${ICON_SEARCH}<span class="typed">${t("a.typed")}</span></div>
      <ul class="res"><li class="on"><b>${t("a.r1")}</b><small>${t("a.zip")}</small></li><li><b>${t("a.r2")}</b><small>${t("a.zip")}</small></li></ul>
      <div class="mapmini"><i></i></div><div class="btn-s">${t("a.save")}</div></div>`,
    stop: () => { const st = t("stops"); return `<div class="scr"><div class="app-bar"><b>${t("s.title")}</b><small>${t("s.ex")}</small></div>
      <ul class="stops"><li class="on"><div><b>${st[0]}</b><small>${t("s.walk")}</small></div><span class="chip-s">${t("s.rec")}</span></li><li><div><b>${st[1]}</b><small>${t("s.walk2")}</small></div></li></ul>
      <p class="lbl">${t("s.lbl")}</p><div class="busrow"><i class="bus on">142</i><i class="bus">241</i><i class="bus">4212</i></div><div class="sum">${t("s.sum")}</div></div>`; },
    repeat: () => { const d = t("days"); return `<div class="scr"><div class="app-bar"><b>${t("r.title")}</b></div>
      <p class="lbl">${t("r.days")}</p><div class="days-s">${d.map((x, i) => `<i class="${i < 5 ? "on" : ""}">${x}</i>`).join("")}</div>
      <p class="lbl">${t("r.time")}</p><div class="timebig">08:00</div>
      <div class="row-s">${t("r.n1")}<i class="sw on"></i></div><div class="row-s">${t("r.n2")}<i class="sw"></i></div>
      <div class="sum">${t("r.sum")}</div></div>`; },
  };
  let storyIdx = 0;
  function renderPhone(el, names, active = 0) {
    const holder = el.classList.contains("phone") ? el : (el.querySelector(".phone") || el.appendChild(Object.assign(document.createElement("div"), { className: "phone" })));
    holder.innerHTML = `<div class="phone-screen">${names.map((n) => SCREENS[n]()).join("")}</div>`;
    const scrs = $$(".scr", holder); (scrs[active] || scrs[0]).classList.add("on");
  }
  function renderPhones() {
    $$("[data-screens]").forEach((el) => renderPhone(el, el.dataset.screens.split(","), el.id === "storyPhone" ? storyIdx : 0));
    bindHero();
  }

  /* ---------------- 히어로 폰: 알림 시뮬레이션 ---------------- */
  const hero = { timeEl: null, notif: null, next: null, sim: 0, hold: 0, chimed: false, lastMin: -1, visible: true, ph: null };
  const BUS = 8 * 60, DEPART = BUS - 8, START = DEPART - 8, END = BUS + 1, RATE = 40;
  function bindHero() {
    hero.ph = $('.phone[data-anim="hero"]'); if (!hero.ph) return;
    hero.timeEl = $("[data-lock-time]", hero.ph); hero.notif = $("[data-notif]", hero.ph); hero.next = $("[data-lock-next]", hero.ph);
    hero.sim = hero.sim || START * 60; renderHero();
  }
  function renderHero() {
    if (!hero.timeEl) return;
    const m = Math.floor(hero.sim / 60), go = hero.sim >= DEPART * 60;
    hero.timeEl.textContent = PA.fmt(m);
    hero.notif.classList.toggle("show", go && hero.sim < BUS * 60);
    hero.next.innerHTML = go ? t("lock.go") : t("lock.next");
    if (go && !hero.chimed) { hero.chimed = true; ui.chime(); }
  }
  (function heroLoop() {
    let last = performance.now();
    new IntersectionObserver((es) => (hero.visible = es[0].isIntersecting)).observe($("#heroPhone"));
    if (reduce) { hero.sim = DEPART * 60; return; }
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.1); last = now;
      if (!hero.visible || !hero.timeEl || document.body.classList.contains("gated")) return;
      if (hero.hold > 0) { hero.hold -= dt; return; }
      const before = hero.sim; hero.sim += dt * RATE;
      if (hero.sim >= END * 60) { hero.sim = START * 60; hero.chimed = false; }
      else if (before < DEPART * 60 && hero.sim >= DEPART * 60) hero.hold = 3.4;
      renderHero();
    })(last);
  })();

  /* ---------------- 스토리: 스크롤하면 폰 화면이 바뀜 ---------------- */
  (function story() {
    const steps = $$(".story-step"), dots = $$("#storyDots li");
    const set = (i) => {
      if (i === storyIdx) return; storyIdx = i; ui.step();
      $$("#storyPhone .scr").forEach((s, k) => s.classList.toggle("on", k === i));
      steps.forEach((s, k) => s.classList.toggle("on", k === i));
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
    };
    // 화면 가운데 높이에 걸쳐 있는 단계를 활성화 (스크롤 위치로 직접 계산해서, 다른 페이지 안에 넣어 보여 줘도 똑같이 동작함)
    let queued = false;
    const check = () => {
      queued = false; const mid = innerHeight / 2;
      steps.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) set(i); });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
    addEventListener("scroll", queue, { passive: true }); addEventListener("resize", queue); queue();
  })();

  /* ---------------- 기능 카드 ---------------- */
  function renderMiniDays() { const d = t("days"); $$(".mini-days i").forEach((i) => (i.textContent = d[+i.dataset.day])); }
  (function recalc() {
    const nw = $("#recalcNew"), why = $("#recalcWhy"); if (!nw || reduce) return;
    const seq = [["07:50", { ko: "버스가 2분 일찍 와요", en: "The bus is 2 minutes early" }], ["07:55", { ko: "버스가 3분 늦어져요", en: "The bus is 3 minutes late" }], ["07:52", { ko: "예정대로 와요", en: "The bus is on time" }]];
    let i = 0, visible = false;
    new IntersectionObserver((es) => (visible = es[0].isIntersecting)).observe(nw);
    setInterval(() => {
      if (!visible) return; i = (i + 1) % seq.length;
      nw.textContent = seq[i][0]; why.textContent = seq[i][1][PA.lang]; why.removeAttribute("data-i");
      nw.classList.remove("flash"); void nw.offsetWidth; nw.classList.add("flash");
    }, 2600);
  })();

  /* ---------------- 설정 방법: 알람 맞추듯 ---------------- */
  const setup = (() => {
    const busEl = $("#busTime"), dist = $("#dist"), buf = $("#buf"), delay = $("#delay"), stopSel = $("#stopSel"), busCustom = $("#busCustom");
    const led = $("#departLed"), summary = $("#summary"), push = $("#push"), daysBox = $("#days"), busRow = $("#busRow");
    const out = { dist: $("#distOut"), buf: $("#bufOut"), delay: $("#delayOut") };
    const tlWalk = $("#tlWalk"), tlWait = $("#tlWait"), tlA = $("#tlA"), tlB = $("#tlB"), pushB = $("#pushB");
    const STOP_M = [520, 810, 1100], BUSES = ["142", "241", "4212"];
    const state = { days: new Set([0, 1, 2, 3, 4]), bus: 0 };
    const PRESETS = [
      { time: "08:00", stop: 0, dist: 520, bus: 0, buf: 0, delay: 0 },
      { time: "07:30", stop: 1, dist: 810, bus: 1, buf: 2, delay: 0 },
      { time: "18:40", stop: 0, dist: 340, bus: 2, buf: 1, delay: 3 },
    ];
    let lastTick = 0, shown = null, raf = 0;

    function buildDays() {
      const names = t("days");
      if (!daysBox.children.length) {
        names.forEach((n, i) => {
          const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.dataset.i = i;
          b.addEventListener("click", () => { state.days.has(i) ? state.days.delete(i) : state.days.add(i); ui.click(); calc(false); });
          daysBox.appendChild(b);
        });
      }
      [...daysBox.children].forEach((b, i) => { b.textContent = names[i]; const on = state.days.has(i); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    }
    function buildStops() {
      const cur = stopSel.selectedIndex < 0 ? 0 : stopSel.selectedIndex, names = t("stops");
      stopSel.innerHTML = names.map((n, i) => `<option value="${i}">${t("stopOpt", { name: n, m: STOP_M[i] })}</option>`).join("");
      stopSel.selectedIndex = cur;
    }
    function buildBuses() {
      if (!busRow.children.length) {
        BUSES.forEach((n, i) => {
          const b = document.createElement("button"); b.type = "button"; b.className = "busc"; b.textContent = n;
          b.addEventListener("click", () => { state.bus = i; busCustom.value = ""; ui.click(); calc(false); });
          busRow.appendChild(b);
        });
      }
      refreshBuses();
    }
    function refreshBuses() {
      [...busRow.children].forEach((b, i) => { const on = !busCustom.value && state.bus === i; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    }
    const busNo = () => (busCustom.value.trim() || BUSES[state.bus]);
    const walkMin = () => Math.max(1, Math.round(+dist.value / 67));

    function rollTo(target) {
      cancelAnimationFrame(raf);
      if (shown === null || reduce) { shown = target; led.textContent = PA.fmt(target); return; }
      const from = shown, t0 = performance.now(), dur = 460;
      const step = (now) => {
        const p = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
        shown = from + (target - from) * e; led.textContent = PA.fmt(shown);
        if (p < 1) raf = requestAnimationFrame(step); else { shown = target; led.textContent = PA.fmt(target); }
      };
      raf = requestAnimationFrame(step);
    }
    function daysLabel() {
      const d = [...state.days].sort((a, b) => a - b), k = d.join(",");
      if (!d.length) return "";
      if (k === "0,1,2,3,4") return t("weekdays");
      if (k === "5,6") return t("weekends");
      if (d.length === 7) return t("everyday");
      return d.map((i) => t("days")[i]).join(PA.lang === "ko" ? "·" : ", ");
    }

    function calc(beep) {
      const [h, m] = (busEl.value || "08:00").split(":").map(Number);
      const bus = h * 60 + m, w = walkMin(), b = +buf.value, d = +delay.value;
      const arrive = bus + d, depart = arrive - w - b, no = busNo();
      out.dist.textContent = t("dist", { m: dist.value, n: w });
      out.buf.textContent = t("min", { n: b });
      out.delay.textContent = d === 0 ? t("onTime") : d > 0 ? t("later", { n: d }) : t("earlier", { n: -d });
      rollTo(depart);
      const lbl = daysLabel();
      summary.textContent = lbl ? t("summary", { days: lbl, time: PA.fmt(depart), bus: no }) : t("noDays");
      tlWalk.style.flexGrow = Math.max(w, 0.0001); tlWait.style.flexGrow = b;
      tlA.textContent = t("leave", { time: PA.fmt(depart) });
      tlB.textContent = d === 0 ? t("busAt", { time: PA.fmt(bus) }) : t("busAtD", { time: PA.fmt(arrive), sched: PA.fmt(bus) });
      pushB.textContent = t("push", { bus: no, clock: PA.clock(arrive), n: w });
      refreshBuses();
      push.classList.remove("bump"); void push.offsetWidth; push.classList.add("bump");
      if (beep) { const n = performance.now(); if (n - lastTick > 70) { lastTick = n; ui.tick(beep); } }
    }
    const norm = (el) => (el.value - el.min) / (el.max - el.min);
    busEl.addEventListener("input", () => { unpreset(); calc(0.4); });
    [dist, buf, delay].forEach((el) => el.addEventListener("input", () => { unpreset(); calc(norm(el)); }));
    busCustom.addEventListener("input", () => { busCustom.value = busCustom.value.replace(/[^0-9a-zA-Z가-힣]/g, ""); unpreset(); calc(0.5); });
    stopSel.addEventListener("change", () => { dist.value = STOP_M[stopSel.selectedIndex]; unpreset(); ui.click(); calc(false); });
    $("#homeAddr").addEventListener("input", () => ui.tick(Math.random()));
    $$("[data-quick]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.quick; state.days = new Set(k === "weekday" ? [0, 1, 2, 3, 4] : k === "weekend" ? [5, 6] : [0, 1, 2, 3, 4, 5, 6]);
      ui.click(); buildDays(); calc(false);
    }));
    const presets = $$(".preset");
    const unpreset = () => presets.forEach((p) => p.classList.remove("on"));
    presets.forEach((p) => p.addEventListener("click", () => {
      const v = PRESETS[+p.dataset.preset];
      presets.forEach((x) => x.classList.toggle("on", x === p));
      busEl.value = v.time; stopSel.selectedIndex = v.stop; dist.value = v.dist; state.bus = v.bus; busCustom.value = ""; buf.value = v.buf; delay.value = v.delay;
      state.days = new Set([0, 1, 2, 3, 4]); ui.click(); buildDays(); calc(false);
    }));
    $("#saveBtn").addEventListener("click", () => { ui.send(); toast(t("saved")); });

    buildDays(); buildStops(); buildBuses(); calc(false);
    return { relang() { buildDays(); buildStops(); refreshBuses(); calc(false); } };
  })();

  /* ---------------- 문의 창 ---------------- */
  // 메일 앱 열기: 임시 링크를 눌러서 연다 (메일 앱이 없어도 페이지가 빈 화면으로 넘어가지 않음)
  function openMail(url) {
    const a = document.createElement("a"); a.href = url; a.rel = "noopener"; a.style.display = "none";
    document.body.appendChild(a); a.click(); a.remove();
  }
  (function contact() {
    const dlg = $("#contact"); if (!dlg) return;
    const s1 = $("#ctStep1"), s2 = $("#ctStep2"), title = $("#ctKindTitle"), msg = $("#ctMsg"), reply = $("#ctReply");
    let kind = "idea";
    const show = (step) => { s1.hidden = step !== 1; s2.hidden = step !== 2; };
    const pick = (k) => { kind = k; title.textContent = t("kind")[k]; show(2); setTimeout(() => msg.focus(), 50); };
    function open(k) {
      if (typeof dlg.showModal !== "function") { openMail("mailto:" + CONTACT_EMAIL); return; }
      show(1); dlg.showModal(); document.body.classList.add("modal-open"); ui.open();
      if (k) pick(k);
    }
    $$("[data-open-contact]").forEach((b) => b.addEventListener("click", () => open(b.dataset.openContact || "")));
    $$(".ct-opt").forEach((b) => b.addEventListener("click", () => { ui.click(); pick(b.dataset.kind); }));
    $("#ctBack").addEventListener("click", () => { ui.click(); show(1); });
    dlg.addEventListener("close", () => { document.body.classList.remove("modal-open"); show(1); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

    async function copyText(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch {}
      try {   // 클립보드 권한이 없을 때의 대체 방법 (창 안에 임시 입력칸을 만들어 복사)
        const ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
        dlg.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
        const ok = document.execCommand("copy"); ta.remove(); return ok;
      } catch { return false; }
    }
    $("#ctCopy").addEventListener("click", async () => {
      if (await copyText(CONTACT_EMAIL)) { toast(t("copied")); ui.click(); } else toast(t("copyFail"));
    });
    $("#ctSend").addEventListener("click", async () => {
      const text = msg.value.trim(); if (!text) { toast(t("noMessage")); msg.focus(); return; }
      const label = t("kind")[kind];
      if (CONTACT_ENDPOINT) {
        try {
          const r = await fetch(CONTACT_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ kind: label, message: text, email: reply.value.trim(), lang: PA.lang }) });
          if (!r.ok) throw new Error(String(r.status));
          ui.send(); toast(t("sent")); msg.value = ""; dlg.close();
        } catch { toast(t("sendFail")); }
        return;
      }
      const subject = t("subject", { kind: label });
      const body = text + (reply.value.trim() ? "\n\n" + t("bodyReply", { email: reply.value.trim() }) : "");
      ui.send(); toast(t("mailOpened"));
      openMail(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    });
  })();

  /* ---------------- 상단: 진행 막대 · 스크롤 스파이 · 소리 · 언어 ---------------- */
  const topbar = $("#nav"), bar = $("#progress");
  let scrollP = 0;
  const onScroll = () => {
    topbar.classList.toggle("scrolled", scrollY > 24);
    const max = document.documentElement.scrollHeight - innerHeight;
    scrollP = max > 0 ? clamp(scrollY / max, 0, 1) : 0;
    bar.style.width = scrollP * 100 + "%";
    PA.audio.setUrgency(0.04 + scrollP * 0.9);   // 아래로 갈수록 곡이 천천히 빨라짐
  };
  onScroll(); addEventListener("scroll", onScroll, { passive: true });

  // 상단 알약 내비: 화면의 45% 높이에 걸쳐 있는 섹션의 링크를 켬 (링크가 없는 섹션에서는 직전 상태 유지)
  const links = $$(".pill-links a");
  const spySecs = links.map((a) => ({ a, el: $(a.getAttribute("href")) })).filter((x) => x.el);
  let spyQueued = false;
  const spyCheck = () => {
    spyQueued = false; const y = innerHeight * 0.45;
    const hit = spySecs.find(({ el }) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
    if (hit) links.forEach((a) => a.classList.toggle("active", a === hit.a));
  };
  const spyQueue = () => { if (!spyQueued) { spyQueued = true; requestAnimationFrame(spyCheck); } };
  addEventListener("scroll", spyQueue, { passive: true }); addEventListener("resize", spyQueue); spyQueue();

  const soundBtn = $("#soundBtn"), soundLabel = $("#soundLabel");
  function syncSoundUI() {
    const on = PA.audio.isOn();
    soundBtn.setAttribute("aria-pressed", String(on));
    soundLabel.textContent = on ? t("soundOff") : t("soundOn");
  }
  soundBtn.addEventListener("click", () => { PA.audio.toggle(); syncSoundUI(); if (PA.audio.isOn()) ui.open(); });

  $$(".langsw button").forEach((b) => b.addEventListener("click", () => { setLang(b.dataset.lang); ui.click(); }));
  function setLang(l) {
    try { localStorage.setItem("pa-lang", l); } catch {}
    PA.applyLang(l);
  }
  document.addEventListener("pa:lang", () => { renderPhones(); renderMiniDays(); setup.relang(); syncSoundUI(); });

  /* ---------------- 등장 효과 ---------------- */
  $$(".cards, .bento, .road, .faq, .duo").forEach((g) => $$(".reveal", g).forEach((el, i) => el.style.setProperty("--d", `${i * 0.08}s`)));
  $$(".hero .reveal").forEach((el, i) => el.style.setProperty("--d", `${0.35 + i * 0.12}s`));
  let io = null;
  function observeReveals() {
    const targets = $$(".reveal, .split, #flow, #cmpWrap, .road-track, .six-end");
    if (!("IntersectionObserver" in window) || reduce) { targets.forEach((el) => el.classList.add("in")); return; }
    if (io) io.disconnect();
    io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting && !document.body.classList.contains("gated")) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    targets.filter((el) => !el.classList.contains("in")).forEach((el) => io.observe(el));
  }

  /* ---------------- 커서 링 · 자석 버튼 ---------------- */
  const cur = $(".cursor");
  if (fine && !reduce) {
    let cx = 0, cy = 0, tx = 0, ty = 0;
    addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; cur.classList.add("show"); });
    document.addEventListener("pointerleave", () => cur.classList.remove("show"));
    (function loop() { cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2; cur.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
    document.addEventListener("pointerover", (e) => { cur.classList.toggle("big", !!(e.target.closest && e.target.closest("a, button, input, select, textarea, summary, .spot"))); });
    $$(".magnetic").forEach((el) => {
      el.addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(); el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`; });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }

  /* ---------------- 폰 기울기 (마우스 따라 3D) ---------------- */
  if (fine && !reduce) {
    document.addEventListener("pointermove", (e) => {
      $$(".phone.tilt").forEach((ph) => {
        const host = ph.closest(".hero-phone, .story-col-phone"); if (!host) return;
        const hr = host.getBoundingClientRect();
        if (e.clientX < hr.left - 60 || e.clientX > hr.right + 60 || e.clientY < hr.top - 60 || e.clientY > hr.bottom + 60) { ph.style.transform = ""; return; }
        const r = ph.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width * 1.4), dy = (e.clientY - (r.top + r.height / 2)) / (r.height * 1.4);
        ph.style.transform = `perspective(1000px) rotateY(${clamp(dx, -1, 1) * 12}deg) rotateX(${clamp(dy, -1, 1) * -9}deg)`;
      });
    }, { passive: true });
  }

  /* ---------------- 입장 화면 ---------------- */
  (function gate() {
    const g = $("#gate"), params = new URLSearchParams(location.search);
    // 검색엔진 로봇: 입장 화면 없이, 원문인 한국어로 본문을 바로 보여 준다 (로봇의 브라우저 언어는 보통 영어라서 따로 고정)
    const isBot = /bot|crawl|spider|slurp|yeti|daum|bingpreview|google-inspectiontool|lighthouse|facebookexternalhit/i.test(navigator.userAgent);
    let wantSound = true;
    const startLang = params.get("lang") || (isBot ? "ko" : null) || (() => { try { return localStorage.getItem("pa-lang"); } catch { return null; } })() || ((navigator.language || "ko").toLowerCase().startsWith("ko") ? "ko" : "en");
    PA.applyLang(startLang === "en" ? "en" : "ko");

    const skip = isBot || params.get("gate") === "0" || (() => { try { return sessionStorage.getItem("pa-gate") === "1"; } catch { return false; } })();
    const finish = () => {
      document.body.classList.remove("gated");
      g.classList.add("leaving");
      setTimeout(() => { g.remove(); if (PA.stopGateCanvas) PA.stopGateCanvas(); }, 1100);
      observeReveals(); syncSoundUI();
    };
    if (skip || !g) { if (g) g.remove(); document.body.classList.remove("gated"); observeReveals(); syncSoundUI(); return; }

    document.body.classList.add("gated");
    const def = PA.lang;
    $$(".gate-lang", g).forEach((b) => b.classList.toggle("suggest", b.dataset.lang === def));
    const sb = $("#gateSound"), sl = $("#gateSoundLabel");
    sb.addEventListener("click", () => {
      wantSound = !wantSound; sb.setAttribute("aria-pressed", String(wantSound));
      sl.textContent = wantSound ? "Sound on · 소리 켜기" : "Sound off · 소리 끄기";
    });
    $$(".gate-lang", g).forEach((b) => b.addEventListener("click", () => {
      setLang(b.dataset.lang);
      try { sessionStorage.setItem("pa-gate", "1"); } catch {}
      if (wantSound) PA.audio.start();      // 클릭이 소리를 켜는 사용자 동작입니다
      finish();
      if (wantSound) setTimeout(() => ui.open(), 400);
    }));
    $$(".gate-lang", g)[def === "en" ? 1 : 0].focus();
  })();

  renderPhones(); renderMiniDays(); PA.fx.init();
})();
