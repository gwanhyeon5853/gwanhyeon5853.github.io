/* ============================================================
   PilotAi · 한국어 / English
   - HTML 안의 한국어 문장이 기본값(원문)입니다.
   - 영어는 아래 EN 사전에서 data-i / data-ih 키로 찾아 바꿉니다.
   - 스크립트가 만드는 문구(T)는 한국어·영어 둘 다 여기 있습니다.
   ============================================================ */
(() => {
  "use strict";
  const PA = (window.PA = window.PA || {});

  const EN = {
    "skip": "Skip to content",
    "nav.aria": "Sections",
    "nav.problem": "Problem",
    "nav.how": "How it works",
    "nav.setup": "Setup",
    "nav.compare": "Compare",
    "nav.roadmap": "Roadmap",
    "nav.faq": "FAQ",
    "nav.contact": "Contact",

    "hero.chip": "Concept deck · Seoul first",
    "hero.h1": "Stop waiting for the bus.<br>Just know <em>when to leave</em>.",
    "hero.lead": "Save your home address and your bus time once. PilotAi works out how long the walk to the stop takes, matches it with the bus arrival, and tells you <strong>the exact moment to leave home</strong>.",
    "hero.cta1": "Calculate my leave time",
    "hero.cta2": "See how it works",
    "hero.facts.aria": "Key features",
    "hero.f1b": "Your days",
    "hero.f1": "Repeat on the days you choose",
    "hero.f2b": "Auto",
    "hero.f2": "Walking time, calculated",
    "hero.f3b": "Live",
    "hero.f3": "Follows arrival changes",
    "hero.note": "Screens and numbers are examples to help explain the idea.",

    "tk.1": "07:52 <b>Time to leave</b>",
    "tk.2": "08:00 Bus arrives",
    "tk.3": "8 min walk",
    "tk.4": "Your own days",
    "tk.5": "2 min buffer",
    "tk.6": "Next bus 08:12",

    "problem.eyebrow": "The problem",
    "problem.h2": "Same time, same bus.<br>Yet you <em>do the math</em> every day, and sometimes miss it.",
    "problem.sub": "Bus apps tell you “when the bus comes.” What you really want to know is <b>“when to leave the house.”</b>",
    "problem.tg.l": "Math in your head",
    "problem.tg.r": "One alert",
    "problem.tg.hint": "Scroll, or move your mouse over it. The scattered pieces snap into one.",
    "lane.bad.tag": "Until now",
    "lane.bad.h": "Doing the math yourself",
    "lane.bad.1": "Open the app, see “arrives 08:00”",
    "lane.bad.2": "“How long is the walk again?”",
    "lane.bad.3": "Plenty of time, I think. Head out.",
    "lane.bad.4": "8-minute walk, reach the stop",
    "lane.bad.5": "The bus came early and already left at 07:57",
    "lane.good.h": "Done with one alert",
    "lane.good.t0": "Yesterday",
    "lane.good.1": "Save your days, time and bus once",
    "lane.good.2": "“Time to leave!” alert",
    "lane.good.3": "8-minute walk, leave right then",
    "lane.good.4": "Reach the stop",
    "lane.good.5": "Board the bus",
    "lane.legend": "The times and wording in both flows are examples to help explain the idea.",
    "pain.a.h": "You only see the arrival",
    "pain.a.p": "“Arrives in 5 minutes” is helpful, but it doesn't know how long your walk to the stop takes.",
    "pain.b.h": "Same math, every day",
    "pain.b.p": "Commutes and school runs barely change, yet you open the app and subtract in your head every single time.",
    "pain.c.h": "Buses keep changing",
    "pain.c.p": "Arrival times shift with traffic. An alarm you set once has no idea.",

    "how.eyebrow": "How it works",
    "how.h2": "Set it once.<br>It works things out <em>every day</em>.",
    "how.sub": "Say you save “a weekday 8 o'clock bus.” This is what happens. Scroll and the app screen changes.",
    "how.s1.h": "Save your home address",
    "how.s1.p": "Search a road address or postal code and save your home once. A postal code alone can't pinpoint a building, so the goal is to take your exact location from an address search.",
    "how.s2.h": "Pick a stop and a bus",
    "how.s2.p": "Get nearby stops suggested, check the walking distance and time, then pick the bus you take from that stop. The walk is calculated once when you save it.",
    "how.s3.h": "Choose your days and time",
    "how.s3.p": "Set the days you ride and the time the bus leaves. Weekday mornings, weekend afternoons, whatever fits your life, just like setting an alarm.",
    "how.s4.h": "We tell you when to go",
    "how.s4.p": "PilotAi combines the expected arrival with your walking time and sends “Time to leave” at the right moment. Recalculating when the bus runs early or late is a stage 2 goal.",
    "how.formula.aria": "How it is calculated",
    "how.f1": "Bus arrival",
    "how.f2": "Walk to the stop",
    "how.f3": "Buffer",
    "how.f4": "Time to leave home",

    "feat.eyebrow": "What we want to build",
    "feat.h2": "One alert, with <em>only what matters</em>.",
    "stage.1": "Stage 1",
    "stage.2": "Stage 2",
    "stage.3": "Stage 3",
    "feat.walk.h": "Walking time",
    "feat.walk.p": "Calculated from the real walking route, not a straight line. You can adjust it yourself.",
    "feat.walk.home": "Home",
    "feat.walk.stop": "Stop · 8 min walk",
    "feat.days.h": "Repeat on your days",
    "feat.days.p": "Pick the days and time once, and you get the same heads-up every week.",
    "feat.stop.h": "Nearby stop suggestions",
    "feat.stop.p": "See the stops close to home and the buses that serve them, and pick yours easily.",
    "feat.recalc.h": "Live recalculation",
    "feat.recalc.p": "When the expected arrival changes, your leave time changes with it, and you get told again.",
    "feat.recalc.w1": "The bus is 2 minutes early",
    "feat.next.h": "Missed it? Next bus",
    "feat.next.p": "If you miss this bus, we immediately show when to leave for the next one.",
    "feat.voice.h": "Set it by talking",
    "feat.voice.p": "We're exploring an AI input that turns “weekday 8 o'clock bus” into settings, just by saying it.",

    "setup.eyebrow": "Setup",
    "setup.h2": "Like setting an alarm,<br>just <em>six things</em>.",
    "setup.sub": "Days, time, home, stop, walking distance and bus number. You choose all of them. Set them once and PilotAi does the math and sends the alert every time.",
    "six.1": "Days", "six.1s": "The days you want alerts",
    "six.2": "Time", "six.2s": "When your bus leaves",
    "six.3": "Home", "six.3s": "Saved with an address search",
    "six.4": "Stop", "six.4s": "Pick from stops near home",
    "six.5": "Walking distance", "six.5s": "Walking time is automatic",
    "six.6": "Bus number", "six.6s": "The bus you take (more than one is fine)",
    "six.end": "That's all you set. The alerts take care of themselves.",
    "setup.try": "Try it yourself",
    "setup.try.sub": "Everything below is an example you can change. Nothing you type here is saved or sent anywhere.",
    "setup.presets.aria": "Example situations",
    "preset.0": "Commute · 08:00",
    "preset.1": "School · 07:30",
    "preset.2": "Heading home · 18:40 (3 min late)",
    "setup.form.aria": "Alert settings",
    "set.days": "① Days",
    "set.weekday": "Weekdays",
    "set.weekend": "Weekends",
    "set.all": "Every day",
    "set.time": "② Bus departure time",
    "set.home": "③ Home",
    "set.home.ph": "Road address or postal code",
    "set.stop": "④ Stop",
    "set.dist": "⑤ Walking distance",
    "set.bus": "⑥ Bus number",
    "set.bus.ph": "Type your own (e.g. 7016)",
    "set.adv": "Make it more precise (optional)",
    "set.buf": "Buffer",
    "set.delay": "Bus arrival change",
    "res.k": "Time to leave home",
    "res.now": "now",
    "res.go": "Time to leave!",
    "res.save": "Save alarm (example)",

    "cmp.eyebrow": "What already exists",
    "cmp.h2": "Similar services exist.<br><em>So we picked our difference.</em>",
    "cmp.sub": "Based on public app descriptions and service pages. Anything we couldn't confirm is marked “—”.",
    "cmp.th0": "Feature",
    "cmp.th2": "Smart Bus (Korea-wide)",
    "cmp.th3": "Busgak",
    "cmp.th4": "PilotAi goal",
    "cmp.r1": "Real-time bus arrivals",
    "cmp.r2": "Repeating alarm at a set time",
    "cmp.r3": "Leave alert that subtracts walking time",
    "cmp.r4": "Walking time calculated automatically",
    "cmp.r5": "Leave time recalculated as the bus changes",
    "cmp.manual": "manual entry",
    "cmp.legend": "● Confirmed in public descriptions · — Not confirmed · ◎ Goal for PilotAi (not built yet)",
    "cmp.note": "Busgak is a web app made by an individual, and its core idea is the closest to ours. PilotAi aims to differ with “automatic walking time” and “recalculating as things change.”",

    "build.eyebrow": "How we'd build it",
    "build.h2": "Data from <em>public APIs</em>,<br>alerts the <em>free way</em> first.",
    "build.flow.aria": "Data flow",
    "build.n1s": "Bus arrivals",
    "build.n1": "Seoul open data",
    "build.n2s": "Fetch once, share",
    "build.n2": "server",
    "build.n3s": "Web push",
    "build.n3": "Your phone",
    "build.n4s": "Once, when you save",
    "build.n4": "Walking route API",
    "build.c1.tag": "Bus arrivals",
    "build.c1.h": "Seoul open data",
    "build.c1.p": "We use the Seoul Metropolitan Government bus arrival service. It's free with attribution, and the development-tier limit is 1,000 calls a day. So we'll design it to fetch results once per stop and route and share them across users.",
    "build.c2.tag": "Walking time",
    "build.c2.h": "Walking route API",
    "build.c2.p": "Your home and stop don't move, so we only need to calculate the walk once when you save it. The Kakao Maps walking route API is free up to 1,000 calls a day for a first app. You can adjust it yourself, too.",
    "build.c3.tag": "Alerts",
    "build.c3.h": "Start with web push",
    "build.c3.p": "Web push can start for free. For push inside a Toss mini-app, we'll decide after checking the per-message cost and conditions.",
    "build.note": "Stage 1 covers Seoul. Later we'll connect the bus systems of Gyeonggi, Incheon and other regions.",

    "road.eyebrow": "Roadmap",
    "road.h2": "Start small, then <em>get precise</em>.",
    "road.0.n": "Now",
    "road.0.h": "Research and this deck",
    "road.0.1": "Study existing services and data",
    "road.0.2": "Make this concept deck",
    "road.0.3": "Learn and prepare to build",
    "road.1.h": "Prototype · Seoul",
    "road.1.1": "Save address, pick stop and bus",
    "road.1.2": "Calculate walking time",
    "road.1.3": "Alerts for your days and time",
    "road.2.h": "Getting precise",
    "road.2.1": "Recalculate as arrivals change",
    "road.2.2": "Next-bus guidance if you miss one",
    "road.2.3": "Consider more alert channels",
    "road.3.h": "More regions and AI",
    "road.3.1": "Expand to Gyeonggi, Incheon and more",
    "road.3.2": "Set it by talking",
    "road.3.3": "Consider an app release",

    "faq.eyebrow": "FAQ",
    "faq.h2": "Good questions",
    "faq.1q": "Can I use it right now?",
    "faq.1a": "Not yet. This is a concept deck that gathers our idea and research. We plan to build a Seoul prototype first.",
    "faq.2q": "How do I set an alarm?",
    "faq.2a": "Just like setting a phone alarm: choose the days, time, home, stop, walking distance and bus number. Once you've set them, the goal is for PilotAi to do the math and send the alert each time.",
    "faq.3q": "Where will it work?",
    "faq.3a": "Seoul comes first. After that we'll connect the bus information systems of Gyeonggi, Incheon and other regions.",
    "faq.4q": "Why not just ask for a postal code?",
    "faq.4a": "A five-digit postal code can cover many buildings, so it can't tell us the nearest stop or the walking time accurately. We aim to take your home location from an address search that also shows the postal code.",
    "faq.5q": "What if the bus doesn't arrive as expected?",
    "faq.5a": "Even real-time data keeps changing with traffic, so we can't guarantee an exact arrival. That's why you'll choose your own buffer, and recalculating your leave time when arrivals change is planned for stage 2.",
    "faq.6q": "Don't similar apps already exist?",
    "faq.6a": "They do. There are Kakao Bus and Smart Bus, plus a web app by an individual (Busgak) that subtracts walking time. PilotAi focuses on calculating the walk automatically and recalculating as arrivals change.",
    "faq.7q": "How will my location be used?",
    "faq.7a": "We plan to design it so your home address is used only to suggest stops and calculate walking time. A privacy policy will be in place before any real service opens.",
    "faq.8q": "Is it free?",
    "faq.8a": "We haven't set a price yet. Since bus data comes from free public sources, the aim is to keep the basics light enough to start.",

    "cta.h2": "Don't miss<br><em>the next bus.</em>",
    "cta.sub": "The name comes from airport boarding announcements. Just as a flight change is announced right away, we pick up bus delays and early arrivals in real time and tell you when to leave.",
    "cta.contact": "Get in touch",
    "cta.try": "Try the setup",
    "cta.note": "Sign-up for launch news isn't open yet. For now, leave your thoughts through the contact form.",

    "foot.n1": "PilotAi has not launched yet. Every screen, time, and stop or bus name on this page is an example to help explain the idea, not real bus data.",
    "foot.n2": "In a real service, bus arrival information can change with traffic, and an exact arrival is not guaranteed.",
    "foot.n3": "Bus arrival data: Seoul Metropolitan Government bus arrival service (Public Data Portal, public work Type 1, attribution required).",
    "foot.n4": "Comparisons with other services are based on public app descriptions and service pages. Anything we couldn't confirm is marked “—”.",
    "foot.n5": "Nothing you enter in the setup demo is saved or sent.",
    "foot.crumb": "About",
    "foot.browse": "Browse",
    "foot.b1": "At a glance",
    "foot.b2": "The problem",
    "foot.b3": "How it works",
    "foot.b4": "Features",
    "foot.b5": "Setup",
    "foot.b6": "Compared to others",
    "foot.b7": "How we'd build it",
    "foot.b8": "Roadmap",
    "foot.b9": "FAQ",
    "foot.contact": "Contact",
    "foot.c1": "Idea feedback",
    "foot.c2": "Support & investment",
    "foot.c3": "Just looking around",
    "foot.made": "Credits",
    "foot.dev": "Development",
    "foot.dev.n": "Eunyul Kim · Gwanhyeon An",
    "foot.idea": "Idea",
    "foot.idea.n": "Eunyul Kim · Gwanhyeon An",
    "foot.design": "Design",
    "foot.design.n": "Gwanhyeon An",
    "foot.ref": "Design inspiration",

    "ct.close": "Close",
    "ct.title": "Get in touch",
    "ct.sub": "What would you like to talk about?",
    "ct.o1": "Idea feedback",
    "ct.o1s": "Tell us about a frustrating experience, a feature you'd want, or what you think of the idea.",
    "ct.o2": "Support & investment",
    "ct.o2s": "Send us a support, collaboration or investment proposal.",
    "ct.o3": "Just looking around",
    "ct.o3s": "Only browsing? A quick hello is welcome too.",
    "ct.back": "← Choose again",
    "ct.msg": "Message",
    "ct.msg.ph": "Write anything you like.",
    "ct.reply": "Your email for a reply (optional)",
    "ct.reply.ph": "name@example.com",
    "ct.send": "Send by email",
    "ct.copy": "Copy address",
    "ct.note": "“Send by email” opens your mail app with everything filled in. You still need to press send in your mail app for it to go through.",
  };

  /* 스크립트가 만드는 문구 */
  const T = {
    ko: {
      days: ["월", "화", "수", "목", "금", "토", "일"],
      weekdays: "평일", weekends: "주말", everyday: "매일",
      onTime: "예정대로", later: "{n}분 늦게", earlier: "{n}분 일찍", min: "{n}분",
      noDays: "요일을 하나 이상 고르세요",
      summary: "{days} {time}에 알림 · {bus}번",
      leave: "{time} 출발", busAt: "{time} 버스", busAtD: "{time} 버스 (예정 {sched})",
      push: "{bus}번 버스 도착 예정 {clock} · 정류장까지 도보 {n}분",
      dist: "{m}m · 약 {n}분",
      stops: ["○○정류장", "△△정류장", "□□정류장"],
      stopOpt: "{name} · {m}m",
      saved: "알람이 저장됐어요. (예시이며 실제로 저장되지 않아요)",
      copied: "메일 주소를 복사했어요",
      copyFail: "복사하지 못했어요. 주소를 직접 선택해 주세요",
      mailOpened: "메일 앱을 열었어요. 안 열리면 ‘주소 복사’로 직접 보내 주세요",
      sent: "전달됐어요. 고맙습니다!",
      sendFail: "전송하지 못했어요. 메일로 보내기를 이용해 주세요",
      soundOn: "소리 켜기", soundOff: "소리 끄기",
      noMessage: "메시지를 한 줄이라도 적어 주세요",
      kind: { idea: "아이디어 피드백", invest: "지원 및 투자", visit: "구경하러 왔어요" },
      subject: "[PilotAi] {kind}",
      bodyReply: "답장 받을 이메일: {email}",
      clock: (h, m) => `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${String(m).padStart(2, "0")}`,
      // 폰 화면
      "lock.date": "월요일", "lock.next": "다음 알림 <b>07:52</b>", "lock.go": "버스 <b>08:00</b> · 도보 8분",
      "n.title": "지금 출발하세요!", "n.body": "142번 · 08:00 도착 예정 · 도보 8분", "n.now": "지금",
      "a.title": "집 주소 저장", "a.typed": "○○로 00", "a.r1": "서울특별시 ○○구 ○○로 00", "a.r2": "서울특별시 ○○구 ○○로 00-1", "a.zip": "우편번호 00000", "a.save": "이 주소를 집으로 저장",
      "s.title": "가까운 정류장", "s.ex": "예시", "s.rec": "추천", "s.walk": "도보 8분 · 520m", "s.walk2": "도보 12분 · 810m", "s.lbl": "탈 버스", "s.sum": "걷는 시간 8분을 저장했어요",
      "r.title": "알람 설정", "r.days": "요일", "r.time": "버스 출발 시각", "r.n1": "나갈 시간에 알림", "r.n2": "5분 전에도 알림", "r.sum": "평일 07:52에 알려 드려요",
    },
    en: {
      days: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
      weekdays: "Weekdays", weekends: "Weekends", everyday: "Every day",
      onTime: "On time", later: "{n} min late", earlier: "{n} min early", min: "{n} min",
      noDays: "Pick at least one day",
      summary: "Alert at {time} · {days} · Bus {bus}",
      leave: "Leave {time}", busAt: "Bus arrives {time}", busAtD: "Bus arrives {time} (scheduled {sched})",
      push: "Bus {bus} arrives {clock} · {n} min walk to the stop",
      dist: "{m} m · about {n} min",
      stops: ["Stop A", "Stop B", "Stop C"],
      stopOpt: "{name} · {m} m",
      saved: "Alarm saved. (Example only, nothing is actually stored)",
      copied: "Email address copied",
      copyFail: "Couldn't copy. Please select the address manually",
      mailOpened: "Opening your mail app. If it doesn't open, use ‘Copy address’ and write to us directly",
      sent: "Sent. Thank you!",
      sendFail: "Couldn't send. Please use the email option instead",
      soundOn: "Play sound", soundOff: "Mute",
      noMessage: "Please write at least a line",
      kind: { idea: "Idea feedback", invest: "Support & investment", visit: "Just looking around" },
      subject: "[PilotAi] {kind}",
      bodyReply: "Reply to: {email}",
      clock: (h, m) => `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`,
      "lock.date": "Monday", "lock.next": "Next alert <b>07:52</b>", "lock.go": "Bus <b>08:00</b> · 8 min walk",
      "n.title": "Time to leave!", "n.body": "Bus 142 · arrives 08:00 · 8 min walk", "n.now": "now",
      "a.title": "Save home address", "a.typed": "Main St 00", "a.r1": "00 Main St, Example-gu, Seoul", "a.r2": "00-1 Main St, Example-gu, Seoul", "a.zip": "Postal code 00000", "a.save": "Save as home",
      "s.title": "Nearby stops", "s.ex": "example", "s.rec": "Best", "s.walk": "8 min walk · 520 m", "s.walk2": "12 min walk · 810 m", "s.lbl": "Your bus", "s.sum": "Saved an 8 minute walk",
      "r.title": "Alarm settings", "r.days": "Days", "r.time": "Bus departure time", "r.n1": "Alert at leave time", "r.n2": "Also alert 5 min before", "r.sum": "We'll alert you at 07:52 on weekdays",
    },
  };

  const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => (v && v[k] != null ? v[k] : ""));
  PA.lang = "ko";
  PA.EN = EN;
  PA.t = (key, vars) => {
    const d = T[PA.lang] || T.ko;
    const v = d[key] != null ? d[key] : T.ko[key];
    return typeof v === "string" ? fill(v, vars) : v;
  };
  PA.tf = (key) => (T[PA.lang] || T.ko)[key];
  PA.fill = fill;
  PA.fmt = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  PA.clock = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return PA.tf("clock")(Math.floor(m / 60), m % 60); };

  /* ---- 제목 단어 쪼개기 (한 단어씩 올라오는 효과용) ---- */
  function splitNode(node, c) {
    [...node.childNodes].forEach((ch) => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
          const w = document.createElement("span"); w.className = "w";
          const i = document.createElement("span"); i.className = "wi"; i.style.setProperty("--i", c.n++); i.textContent = p;
          w.appendChild(i); frag.appendChild(w);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1 && ch.tagName !== "BR") splitNode(ch, c);
    });
  }
  PA.splitAll = () => document.querySelectorAll("[data-split]").forEach((h) => splitNode(h, { n: 0 }));

  /* ---- 언어 적용 ---- */
  PA.applyLang = (lang) => {
    PA.lang = lang === "en" ? "en" : "ko";
    const en = PA.lang === "en";
    document.documentElement.lang = PA.lang;
    document.querySelectorAll("[data-i],[data-ih]").forEach((el) => {
      const key = el.dataset.i || el.dataset.ih;
      if (el.dataset.ko === undefined) el.dataset.ko = el.innerHTML;
      el.innerHTML = en && EN[key] !== undefined ? EN[key] : el.dataset.ko;
    });
    document.querySelectorAll("[data-ia]").forEach((el) => {
      const [attr, key] = el.dataset.ia.split(":");
      const ko = "ko" + attr.replace(/-/g, "");
      if (el.dataset[ko] === undefined) el.dataset[ko] = el.getAttribute(attr) || "";
      el.setAttribute(attr, en && EN[key] !== undefined ? EN[key] : el.dataset[ko]);
    });
    document.title = en ? "PilotAi · Stop waiting for the bus. Just know when to leave." : "PilotAi 파일럿 에이아이 · 버스 나갈 시간 알림 서비스";
    const md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", en
      ? "Save your home and bus time once, and PilotAi works out the walk to the stop and tells you exactly when to leave. A concept deck for PilotAi."
      : "집 주소와 타는 시간만 저장하면, 정류장까지 걷는 시간을 계산해 ‘지금 출발하세요’를 알려 주는 버스 출발 알림 서비스 PilotAi(파일럿 에이아이)의 소개서입니다. 서울 기준으로 준비 중입니다.");
    document.querySelectorAll(".langsw button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === PA.lang)));
    PA.splitAll();
    document.dispatchEvent(new CustomEvent("pa:lang", { detail: PA.lang }));
  };
})();
