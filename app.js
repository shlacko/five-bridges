(function () {
  "use strict";
  const P = window.Plan;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => P.ymd(new Date());
  const fmt = (s, o) => P.day(s).toLocaleDateString("en-US", o);
  const wd = (s) => fmt(s, { weekday: "short" });
  const md = (s) => fmt(s, { month: "short", day: "numeric" });
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  // ---------- saved on this phone only ----------
  const KEY = "five-bridges-v1";
  const blank = () => ({ v: 1, profile: { raceDist: "half", raceSec: 7500, level: "mid", days: 5, longDay: "sun", lifts: 2, repAdj: 0 },
    start: null, ready: false, log: {}, moves: {}, acts: [], hidden: 0, icuKey: "", lastSync: null,
    care: {}, ask: true, asked: "", liftDays: [], capy: "Capy", motion: "auto", doc: {}, joined: false, matched: null });
  // Older saves and backups lack the newer fields: fill them in, never drop what is there.
  const fill = (d) => ({ ...blank(), ...d, profile: { ...blank().profile, ...d.profile } });
  let S = blank(), canSave = true;
  try { const raw = localStorage.getItem(KEY); if (raw) S = fill(JSON.parse(raw)); } catch { canSave = false; }
  function save() { stamp(); write(); later(); }
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch { canSave = false; toast("This browser will not save your data. Turn off private browsing."); }
  }

  // ---------- one plan on two phones ----------
  // Everything both phones share is a flat list of small entries, each with the time it was last
  // changed. Merging two copies keeps the newer version of every entry, so changes to different
  // things on different phones all survive. The API key and the animation choice stay on each phone.
  const GROUPS = ["log", "moves", "care"], SINGLES = ["profile", "start", "capy", "ask", "asked"];
  const mine = (k) => SINGLES.includes(k) || GROUPS.includes(k.split(":")[0]);
  function flat() {
    const out = {};
    for (const k of SINGLES) if (S[k] !== null && S[k] !== undefined) out[k] = S[k];
    for (const g of GROUPS) for (const [id, v] of Object.entries(S[g])) out[`${g}:${id}`] = v;
    return out;
  }
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  function stamp() {
    const now = flat(), at = (k) => Math.max(Date.now(), (S.doc[k] ? S.doc[k][0] : 0) + 1);
    for (const k in now) if (!S.doc[k] || !same(S.doc[k][1], now[k])) S.doc[k] = [at(k), JSON.parse(JSON.stringify(now[k]))];
    for (const k in S.doc) if (mine(k) && !(k in now) && S.doc[k][1] !== null) S.doc[k] = [at(k), null];
  }
  function merge(x, y) {
    const out = { ...x };
    for (const k in y) if (!out[k] || y[k][0] > out[k][0] || (y[k][0] === out[k][0] && JSON.stringify(y[k][1]) > JSON.stringify(out[k][1]))) out[k] = y[k];
    return out;
  }
  const alike = (x, y) => { const k = Object.keys(x); return k.length === Object.keys(y).length && k.every((i) => y[i] && x[i][0] === y[i][0] && same(x[i][1], y[i][1])); };
  function apply(doc) {
    S.doc = doc;
    const get = (k) => (doc[k] ? doc[k][1] : null), p = get("profile");
    if (goodProfile(p)) S.profile = { ...blank().profile, ...p };
    if (/^\d{4}-\d\d-\d\d$/.test(get("start"))) S.start = get("start");
    if (typeof get("capy") === "string") S.capy = get("capy").slice(0, 20);
    if (typeof get("ask") === "boolean") S.ask = get("ask");
    if (typeof get("asked") === "string") S.asked = get("asked");
    for (const g of GROUPS) S[g] = {};
    for (const k in doc) { const i = k.indexOf(":"), g = k.slice(0, i); if (i > 0 && GROUPS.includes(g) && doc[k][1]) S[g][k.slice(i + 1)] = doc[k][1]; }
  }
  const goodProfile = (p) => !!(p && P.DIST[p.raceDist] && p.raceSec > 0 && ["low", "mid", "high"].includes(p.level) && [4, 5, 6].includes(p.days));
  const logged = (doc) => Object.entries(doc).filter(([k, v]) => k.startsWith("log:") && v[1] && v[1].done).length;

  let tab = "home", calWeek = null, step = 0, weeks = [], pace = null;
  function rebuild() {
    pace = P.paces(S.profile);
    weeks = S.start ? P.build(S.profile, S.start, S.moves, S.care) : [];
  }
  const allSessions = () => weeks.flatMap((w) => w.sessions);
  const find = (id) => allSessions().find((s) => s.id === id);
  const allLifts = () => weeks.flatMap((w) => w.lifts);
  const lifted = (x) => !!(S.log[x.id] || {}).done || S.liftDays.includes(x.date);
  const weekOf = (d) => weeks.find((w) => w.monday === P.monday(d));

  // ---------- what she actually ran ----------
  // A synced run belongs to the workout on its day. If a day has several, the longest is the workout.
  function runOn(date) {
    return S.acts.filter((a) => a.date === date && a.min >= 5).sort((a, b) => b.min - a.min)[0] || null;
  }
  function status(s) {
    const l = S.log[s.id] || {}, act = runOn(s.date);
    if (act) return { done: true, min: act.min, mi: act.mi, hr: act.hr, feel: l.feel, note: l.note, synced: true };
    if (l.done) return { done: true, min: l.min, mi: l.mi, feel: l.feel, note: l.note };
    return { done: false, skipped: !!l.skipped, missed: !l.skipped && s.date < today() };
  }
  function runs() {
    const out = S.acts.map((a) => ({ ...a, synced: true }));
    for (const s of allSessions()) {
      const l = S.log[s.id];
      if (l && l.done && !runOn(s.date)) out.push({ date: s.date, name: s.title, min: l.min, mi: l.mi, sid: s.id });
    }
    return out.sort((a, b) => (a.date < b.date ? 1 : -1));
  }
  const inWeek = (list, mon) => list.filter((r) => P.monday(r.date) === mon);
  const sum = (list, k) => list.reduce((t, x) => t + (x[k] || 0), 0);
  const mi1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const about = (s) => Math.round(P.miles(s, pace));

  // ---------- pictures ----------
  const HEIGHT = { easy: 34, race: 66, long: 80, medium: 90, short: 100 };
  const colour = (p, s) => `var(--${p === "race" ? "race" : p !== "easy" ? "reps" : s.type === "longrun" ? "run" : s.type === "easy" ? "easy" : "rest"})`;
  function bars(s, mini) {
    if (s.type === "race") return `<div class="bars${mini ? " mini" : ""}" aria-hidden="true"><i style="flex:1;height:66%;background:var(--race)"></i></div>`;
    return `<div class="bars${mini ? " mini" : ""}" aria-hidden="true">${P.bars(s).map((b) => `<i style="flex:${b.min};height:${HEIGHT[b.pace]}%;background:${colour(b.pace, s)}"></i>`).join("")}</div>`;
  }
  const steps = (s) => `<ul class="steps">${P.lines(s, pace).map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join("")}</ul>`;

  /** The block as a dial that fills over its 18 weeks. */
  function dial(n, big, small) {
    let ticks = "";
    for (let i = 0; i < 54; i++) ticks += `<path d="M100 32V${i % 3 ? 37 : 41}" transform="rotate(${i * 360 / 54} 100 100)" stroke="var(--tick)" stroke-width="1.6"/>`;
    const at = Math.max(0, n) / 18, C = 2 * Math.PI * 86, r = at * 2 * Math.PI, x = 100 + 86 * Math.sin(r), y = 100 - 86 * Math.cos(r);
    return `<div class="dial"><svg viewBox="0 0 200 200" role="img" aria-label="${n > 0 ? `Week ${n} of the 18-week block` : "The 18-week block has not started"}"><circle cx="100" cy="100" r="86" fill="none" stroke="var(--rest)" stroke-width="14" opacity=".45"/>${ticks}<circle class="arc" cx="100" cy="100" r="86" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(at * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 100 100)"${n > 0 ? "" : " opacity=\"0\""}/><circle class="knob" data-turn="${(at * 360).toFixed(0)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="#1b1b1c" stroke="#fff" stroke-width="5"/></svg><div><b class="num">${big}</b><span class="dim">${small}</span></div></div>`;
  }
  /** A session's own colour: one neon for each kind of run. */
  const own = (s) => (s.type === "race" ? "var(--race)" : `var(--${P.isReps(s.type) ? "reps" : s.type === "longrun" ? "run" : "easy"})`);
  const ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12h8M5.5 7v10M8 5.5v13M16 5.5v13M18.5 7v10M3 10v4M21 10v4"/></svg>';
  const CALL = { easy: "EASY", short: "REPS", medium: "REPS", long: "REPS", longrun: "LONG RUN", race: "RACE DAY" };
  const head = (title, sub) => `<header class="ph"><h1>${title}</h1>${sub ? `<p class="dim">${sub}</p>` : ""}</header>`;
  const where = (w) => (!w ? "" : w.kind === "base" ? "Base week" : w.race ? "Race week" : `Week ${w.n} of 18, ${w.phase.toLowerCase()}`);
  const stat = (label, value, unit) => `<div><dt>${label}</dt><dd class="num">${value}${unit ? ` <small>${unit}</small>` : ""}</dd></div>`;
  const size = (s) => (s.type === "race" ? "26.2 miles" : `${P.durText(s.min)}, about ${plural(about(s), "mile")}`);

  // ---------- motion ----------
  // Rules: quick and small for things she does often, bigger only for rare moments
  // (first look at a page, finishing a workout). Only transform and opacity move, except the dial.
  const less = matchMedia("(prefers-reduced-motion: reduce)"), OUT = "cubic-bezier(.23,1,.32,1)", DRAWER = "cubic-bezier(.32,.72,0,1)";
  const moving = () => S.motion === "on" || (S.motion !== "off" && !less.matches);
  const seen = new Set();
  function play(els, from, opt, gap) {
    [...els].forEach((el, i) => el.animate([from, { opacity: 1, transform: "none" }], { duration: 260, easing: OUT, fill: "backwards", ...opt, delay: (opt.delay || 0) + i * gap }));
  }
  function enter() {
    if (!moving() || !document.body.animate) return;
    const root = $("#main"), first = !seen.has(tab); seen.add(tab);
    play($$(".wrap > *", root).slice(0, 8), { opacity: 0, transform: `translateY(${first ? 14 : 6}px)` }, { duration: first ? 300 : 180 }, first ? 45 : 0);
    if (!first) return;
    const grow = { opacity: 1, transform: "scaleY(.12)" };
    for (const set of $$(".bars:not(.mini), .strip, .road, .block", root)) { const b = $$("i", set); play(b, grow, { duration: 480, delay: 160 }, Math.min(22, 320 / b.length)); }
    play($$(".hist .bar i", root), { opacity: 1, transform: "scaleX(0.05)" }, { duration: 480, delay: 160 }, 30);
    if (tab !== "home") return;
    play($$(".pet", root), { opacity: 0, transform: "translateY(36px) scale(.94)" }, { duration: 520, delay: 120, easing: "cubic-bezier(.34,1.4,.64,1)" }, 0);
    play($$(".say", root), { opacity: 0, transform: "scale(.95)" }, { duration: 240, delay: 420 }, 0);
    const arc = $(".arc", root), knob = $(".knob", root), slow = { duration: 1000, delay: 200, easing: OUT, fill: "backwards" };
    if (arc && +knob.dataset.turn) {
      const len = arc.getAttribute("stroke-dasharray").split(" ");
      arc.animate([{ strokeDasharray: `0.1 ${len[1]}` }, { strokeDasharray: len.join(" ") }], slow);
      knob.animate([{ transform: `rotate(-${knob.dataset.turn}deg)` }, { transform: "rotate(0deg)" }], slow);
    }
    for (const dd of $$(".nums dd", root)) count(dd.firstChild);
  }
  /** Runs a plain number up to its value; anything else (a time, a range) stays put. */
  function count(node) {
    const end = node.data, m = /^(\d+(?:\.(\d))?)\s*$/.exec(end); if (!m || +m[1] < 2) return;
    const t0 = performance.now(), dp = m[2] ? 1 : 0;
    const tick = (now) => { const k = Math.min(1, Math.max(0, (now - t0 - 150) / 800)); node.data = k === 1 ? end : (m[1] * (1 - (1 - k) ** 4)).toFixed(dp) + " "; if (k < 1 && node.isConnected) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  /** Finishing a workout: he jumps up from the bottom with confetti in the three run colours. */
  function party() {
    if (!moving() || !document.body.animate) return;
    const box = document.createElement("div"); box.className = "party"; box.setAttribute("aria-hidden", "true");
    box.innerHTML = Array.from({ length: 30 }, (_, i) => `<i style="background:var(--${["easy", "reps", "run"][i % 3]})"></i>`).join("") + `<div>${window.Capy("cheer", 5)}</div>`;
    document.body.append(box);
    $$("i", box).forEach((el, i) => { const x = (Math.random() - 0.5) * Math.min(innerWidth, 620), y = 180 + Math.random() * 260, turn = Math.random() * 900 - 450;
      el.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${x * 0.75}px,${-y}px) rotate(${turn * 0.6}deg)`, opacity: 1, offset: 0.4, easing: "cubic-bezier(.4,0,.7,1)" }, { transform: `translate(${x}px,220px) rotate(${turn}deg)`, opacity: 1 }], { duration: 1700 + Math.random() * 500, delay: 140 + (i % 5) * 25, easing: "cubic-bezier(.1,.7,.3,1)", fill: "both" }); });
    const down = "translateY(calc(100% + 160px))";
    box.lastChild.animate([{ transform: down }, { transform: "none", offset: 0.18, easing: "linear" }, { transform: "none", offset: 0.86, easing: "cubic-bezier(.4,0,.7,1)" }, { transform: down }], { duration: 2500, easing: "cubic-bezier(.34,1.3,.64,1)", fill: "both" });
    setTimeout(() => box.remove(), 2700);
  }

  // ---------- the capybara ----------
  const WEEKLY = ["Week one! Start slower than you think you should.", "Little by little is how this works.", "Three weeks in and look at you go.", "Easier week. Enjoy it, that is an order.",
    "Fresh legs, new weeks. Let's build.", "You are doing hard things on ordinary days.", "Your long runs are getting properly long!", "Another easy week. Snacks are training too.",
    "Halfway. You already know how to do this.", "One run at a time. That is the whole trick.", "Strong is what you are right now.", "Breathe out. This week is lighter.",
    "Big week. Nobody has to be fast, just steady.", "You have earned every mile in your log.", "The longest run is this week. I'll bring snacks.", "The hard part is done. Now we get fresh.",
    "Feeling restless? That is your legs getting ready.", "Race week! You are so ready for this."];
  const BASELY = ["Showing up is the whole job right now.", "Small runs add up to New York.", "No rush. We have time and we have snacks.", "An easy week is still a good week.",
    "You are building something. Keep going.", "Slow miles count just as much.", "Future you says thank you.", "Rest a little more this week. I will too."];
  /** 1 to 5 hearts. Starts at 3; finishing cheers him up more than missing gets him down.
      Days she took off because she was ill are not in the plan, so they never count. */
  function mood() {
    const t = today(), from = P.add(t, -28); let m = 3;
    const all = [...allSessions().map((s) => { const q = status(s); return { d: s.date, ok: q.done, miss: q.skipped ? 0.25 : 0.5 }; }), ...allLifts().map((x) => ({ d: x.date, ok: lifted(x), miss: 0.25 }))];
    for (const x of all.sort((p, q) => (p.d < q.d ? -1 : 1))) if (x.d >= from && (x.d < t || (x.d === t && x.ok))) m = Math.min(5, Math.max(1, m + (x.ok ? 0.5 : -x.miss)));
    return m;
  }
  const HEART = "M8 14.500C3 10.500.8 8 .8 5.200A3.800 3.800 0 0 1 8 3.500a3.800 3.800 0 0 1 7.200 1.700C15.200 8 13 10.500 8 14.500Z";
  const hearts = (m) => `<svg viewBox="0 0 88 16" role="img" aria-label="${Math.round(m * 2) / 2} of 5 hearts"><defs>${[0, 1, 2, 3, 4].map((i) => `<clipPath id="h${i}"><rect width="${Math.max(0, Math.min(1, m - i)) * 16}" height="16"/></clipPath>`).join("")}</defs>${[0, 1, 2, 3, 4].map((i) => `<g transform="translate(${i * 18})"><path d="${HEART}" fill="#d8d5d6"/><path d="${HEART}" fill="#f0506e" clip-path="url(#h${i})"/></g>`).join("")}</svg>`;
  let talk = 0;
  function capybara(s, st, x, w, left) {
    const t = today(), m = mood(), ill = S.care[t] === "rest", done = left < 0 || (s && st.done);
    const pose = left < 0 ? "cheer" : ill ? "sleep" : !s ? "bath" : done ? (x && !lifted(x) ? "lift" : "cheer") : P.isReps(s.type) ? "reps" : s.type;
    const weekly = left < 0 ? "We ran New York! I am so proud of you." : w && w.kind === "block" ? WEEKLY[w.n - 1] : BASELY[((w ? w.n : 1) - 1) % BASELY.length];
    const daily = { sleep: "Shh, we are resting. Getting better comes first.", bath: "Rest day. The bath is warm and so am I.", cheer: "You did it! Happy dance.", lift: "Run done. Now let's pick up something heavy.",
      reps: "Rep day! Quick feet, calm face.", easy: S.care[t] ? "Nice and gentle today. I will match your pace." : "Easy day. Slow enough to tell me a story.", longrun: "Long run! I packed snacks. Did you?", race: "Race day! See you in Central Park." }[pose];
    const lines = (pose === "sleep" || (pose === "cheer" && left >= 0) ? [daily, weekly] : [weekly, daily]).concat(m < 2 ? "I miss our runs. One easy one and I am all smiles." : "Every run or lift you finish cheers me up. Being ill never makes me sad.");
    return `<div class="perch"><div class="say"><p id="line" aria-live="polite">${lines[talk % lines.length]}</p><span class="mood">${hearts(m)}</span></div>
      <button type="button" class="pet" data-act="pet" data-lines="${esc(JSON.stringify(lines))}" aria-label="Pet ${esc(S.capy)}">${window.Capy(pose, m)}<svg class="love" viewBox="0 0 16 16" aria-hidden="true"><path d="${HEART}" fill="#f0506e"/></svg></button></div>`;
  }

  // ---------- home: how far to go, today in one line, her numbers ----------
  function home() {
    const t = today(), left = P.between(t, P.RACE), w = weekOf(t), n = w && w.kind === "block" ? w.n : left < 0 ? 18 : 0, list = runs();
    const s = w && w.sessions.find((x) => x.date === t), st = s && status(s), x = w && w.lifts.find((q) => q.date === t);
    const big = left > 14 ? dial(n, Math.ceil(left / 7), "weeks to go") : left > 0 ? dial(n, left, left === 1 ? "day to go" : "days to go") : dial(n, left ? "Done" : "Today", left ? "26.2 miles" : "race day");
    const next = allSessions().find((q) => q.date > t);
    const day = left < 0 ? `<h2>You ran New York</h2><p>Take two weeks before you run hard again. Every run is saved in your log.</p>`
      : s ? `<h2>Today</h2><strong class="word">${st.done ? "Done" : CALL[s.type]}</strong><p class="what">${esc(s.title)}</p><p>${esc(s.why)}</p>`
      : `<h2>Today</h2><strong class="word">Rest</strong><p>${S.care[t] ? "Rest until you feel better." : "Rest is when your body gets stronger."}</p>${next ? `<p class="dim">${fmt(next.date, { weekday: "long" })}: ${esc(next.title)}</p>` : ""}`;
    const longest = list.reduce((m, r) => Math.max(m, r.mi || 0), 0);
    return `<div class="wrap">${less.matches && S.motion === "auto" ? `<div class="msg row apart still"><p>Your phone is set to reduce motion, so ${esc(S.capy)} is holding still.</p><div class="row"><button class="go" type="button" data-act="motion" data-v="on">Let him move</button><button type="button" data-act="motion" data-v="off">Keep it calm</button></div></div>` : ""}<div class="hometop">${head("New York City Marathon", `Sunday, November 7, 2027${left >= 0 && w ? `. ${where(w)}.` : ""}`)}${capybara(s, st, x, w, left)}</div>
      <div class="top"><section class="card far">${big}<p>${left < 0 ? "All 18 weeks are behind you." : n ? esc(w.say) : `Base weeks for now. Your 18-week block starts ${fmt(P.BLOCK_START, { month: "long", day: "numeric" })}.`}</p></section>
        <section class="card day1${s ? " neon" : ""}"${s ? ` style="--c:${own(s)}"` : ""}>${day}${left < 0 ? "" : `<div class="row foot"><button class="go" type="button" data-tab="today">See today</button>${x ? `<span class="with">${ICON}${lifted(x) ? "Lifting done" : "Lifting too"}</span>` : ""}</div>`}</section></div>
      <section class="card"><h2>Your numbers</h2><dl class="nums">
        ${stat("Marathon estimate", `${P.hmm(pace.finish[0])}–${P.hmm(pace.finish[1])}`)}
        ${stat({ "5k": "Your 5K", "10k": "Your 10K", half: "Your half marathon", full: "Your marathon" }[S.profile.raceDist], hms(S.profile.raceSec))}
        ${stat("Longest run", longest ? mi1(longest) : "0", "mi")}
        ${stat("Miles so far", Math.round(sum(list, "mi")), "mi")}
        ${stat("Runs done", list.length)}
        ${stat("Lifts done", allLifts().filter(lifted).length)}</dl></section>
      <div class="two"><section class="card"><h2>Every week to race day</h2>${road(list, t)}</section>
        <section class="card"><h2>Your paces</h2><ul class="paces">
          <li style="--c:var(--easy)"><span>Easy</span><b class="num">${P.paceText(pace.easy)}</b></li>
          <li style="--c:var(--reps)"><span>Reps</span><b class="num">${P.mmss(pace.short[0])}–${P.mmss(pace.long[1])}</b></li>
          <li style="--c:var(--run)"><span>Long run</span><b class="num">${P.paceText(pace.easy)}</b></li>
          <li style="--c:var(--race)"><span>Race day</span><b class="num">${P.paceText(pace.race)}</b></li></ul><p class="dim small">Minutes per mile, worked out from your race time.</p></section></div>
      ${S.icuKey ? "" : connect()}</div>`;
  }
  const hms = (q) => `${q >= 3600 ? Math.floor(q / 3600) + ":" : ""}${q >= 3600 ? String(Math.floor(q % 3600 / 60)).padStart(2, "0") : Math.floor(q / 60)}:${String(Math.round(q % 60)).padStart(2, "0")}`;
  const connect = () => `<div class="msg row apart"><p>Connect intervals.icu and your runs log themselves.</p><button type="button" data-act="connect">Connect</button></div>`;
  /** One bar a week from her first week to the race: the plan behind, what she ran in front. */
  function road(list, t) {
    const run = (w) => sum(inWeek(list, w.monday), "min"), top = Math.max(60, ...weeks.map((w) => Math.max(w.minutes, run(w)))), cur = P.monday(t);
    const done = weeks.filter((w) => w.monday <= cur), total = sum(done.map((w) => ({ m: run(w) })), "m");
    return `<div class="road" role="img" aria-label="${done.length} of ${weeks.length} weeks started, ${P.durText(Math.round(total))} run so far">${weeks.map((w) => `<i class="${w.monday === cur ? "now" : ""}${w.race ? " race" : ""}" style="height:${w.race ? 100 : Math.max(6, w.minutes / top * 100).toFixed(1)}%"><u style="height:${w.race ? 0 : Math.min(100, run(w) / Math.max(1, w.minutes) * 100).toFixed(1)}%"></u></i>`).join("")}</div>
      <div class="row apart small dim"><span>${md(weeks[0].monday)}</span><span class="key"><i class="a"></i>You ran <i class="b"></i>Planned</span><span>Nov 7</span></div>`;
  }

  // ---------- today ----------
  function liftRow(x) {
    return `<button type="button" class="lift${lifted(x) ? " ok" : ""}" data-open="${x.id}">${ICON}<span><b>${esc(x.title)}</b><span class="dim small">${lifted(x) ? "Lifting done" : `Lifting, about ${x.min} min${x.light ? ", light" : ""}`}</span></span></button>`;
  }
  function todayView() {
    const t = today(), left = P.between(t, P.RACE), w = weekOf(t);
    if (left < 0) return `<div class="wrap">${head("Today")}<section class="card"><strong class="word">Rest</strong><p>You did it. Take two weeks before you run hard again.</p></section></div>`;
    const s = w && w.sessions.find((x) => x.date === t), st = s && status(s), off = w && w.off.find((x) => x.date === t), next = allSessions().find((x) => x.date > t);
    const main = s ? `<section class="card neon" style="--c:${own(s)}"><strong class="word">${st.done ? "Done" : CALL[s.type]}</strong>
        <p class="what">${esc(s.title)}</p><p>${esc(s.why)}</p>${bars(s)}${steps(s)}<p><b>How it should feel:</b> ${esc(P.TYPES[s.type].feel)}</p>
        <div class="row foot"><button class="go" type="button" data-open="${s.id}">${st.done ? "See your run" : "Log this run"}</button></div></section>`
      : `<section class="card"><strong class="word">Rest</strong><p>${off ? "Rest until you feel better. This run is off your plan, and there is no need to make it up." : "No running today. Rest is when your body gets stronger."}</p>
        ${next ? `<h2>Next, ${fmt(next.date, { weekday: "long" })}</h2><p class="what"><i style="background:${own(next)}"></i>${esc(next.title)}</p>${bars(next)}<div class="row foot"><button type="button" data-open="${next.id}">Open workout</button></div>` : ""}</section>`;
    const planned = w ? w.sessions : [], mine = inWeek(runs(), P.monday(t));
    // Two of the last two rep days felt too hard: offer slower reps, never apply it alone.
    const lastReps = allSessions().filter((x) => P.isReps(x.type) && x.date <= t && status(x).done && status(x).feel).slice(-2);
    const tooHard = lastReps.length === 2 && lastReps.every((x) => status(x).feel === "hard") && S.profile.adjAt !== lastReps[1].id;
    const top = Math.max(60, ...planned.map((x) => x.min));
    const strip = [...Array(7)].map((_, i) => {
      const d = P.add(P.monday(t), i), x = planned.find((q) => q.date === d), l = w && w.lifts.find((q) => q.date === d), nm = `<span>${wd(d)[0]}</span>`, now = d === t ? " now" : "", mark = `<em>${l ? ICON : ""}</em>`;
      if (!x) return `<div class="${now}">${mark}<i class="none"></i>${nm}</div>`;
      const ok = status(x).done, race = x.type === "race";
      return `<button type="button" class="${now}${ok ? " ok" : ""}" data-open="${x.id}" aria-label="${fmt(d, { weekday: "long" })}: ${esc(x.title)}${ok ? ", done" : ""}${l ? ", and lifting" : ""}">${mark}<i style="height:${race ? 100 : Math.max(12, Math.round(x.min / top * 100))}%;background:${own(x)}"></i>${nm}</button>`;
    }).join("");
    const lift = w && w.lifts.find((x) => x.date === t);
    return `<div class="wrap">${head(fmt(t, { weekday: "long", month: "long", day: "numeric" }), where(w))}
        ${toning() ? `<div class="msg row apart"><p><b>${S.care[t] === "rest" ? "You are resting." : S.care[t] ? "Today is toned down." : "Your next days are toned down."}</b> ${careEnd()}</p><button type="button" data-act="better">${S.care[t] === "rest" ? "I feel better" : "Back to the full plan"}</button></div>`
        : S.ask && S.asked !== t && !(st && st.done) ? `<div class="msg row apart"><p><b>How do you feel today?</b></p><div class="row"><button type="button" data-act="good">Good</button><button type="button" data-act="unwell">Not great</button></div></div>` : ""}
        ${tooHard ? `<div class="msg stack"><p><b>Your last two rep days felt too hard.</b> Reps should feel controlled, so let's slow them by 10 seconds a mile.</p><div class="row"><button class="go" type="button" data-act="slow" data-id="${lastReps[1].id}">Slow my reps</button><button type="button" data-act="noslow" data-id="${lastReps[1].id}">Keep them</button></div></div>` : ""}
        <div class="ov">${main}<div class="sidecol">
          ${lift ? `<section class="card"><h2>Then lift</h2>${liftRow(lift)}<p>${esc(lift.why)} ${s ? "Run first, then lift a few hours later if you can." : ""}</p></section>` : ""}
          <section class="card"><div class="row apart"><h2>This week</h2><button class="quiet" type="button" data-tab="calendar">Calendar</button></div><div class="strip">${strip}</div><p class="dim">${planned.filter((x) => status(x).done).length} of ${plural(planned.length, "run")} done, ${mi1(sum(mine, "mi"))} of ${Math.round(planned.reduce((q, x) => q + P.miles(x, pace), 0))} miles</p></section>
          ${S.icuKey ? `<section class="card">${syncRow()}</section>` : ""}</div></div>
        ${toning() || (S.ask && S.asked !== t && !(st && st.done)) ? "" : `<div><button class="quiet" type="button" data-act="unwell">Not feeling well?</button></div>`}</div>`;
  }
  const toning = () => Object.keys(S.care).some((d) => d >= today());
  const careEnd = () => { const d = Object.keys(S.care).filter((k) => k >= today()).sort().at(-1); return d && d > today() ? `The full plan is back ${fmt(P.add(d, 1), { weekday: "long", month: "short", day: "numeric" })}.` : "The full plan is back tomorrow."; };

  // ---------- not feeling well ----------
  // "ease" makes runs short and easy and lifts light; "rest" takes them off.
  // After being ill, the next days come back easy rather than straight into reps.
  function toned(how, span) {
    const t = today(), s = allSessions().find((x) => x.date === t), from = s && status(s).done ? P.add(t, 1) : t, lvl = how === "ill" ? "rest" : "ease";
    const care = Object.fromEntries(Object.entries(S.care).filter(([d]) => d < from));
    const last = span === "week" ? P.add(P.monday(from), 6) : from;
    for (let d = from; d <= last; d = P.add(d, 1)) care[d] = lvl;
    if (lvl === "rest") for (let i = 1; i <= (span === "week" ? 3 : 1); i++) care[P.add(last, i)] = "ease";
    delete care[P.RACE];
    return { care, from, last };
  }
  function openCare() {
    const t = today(), s = allSessions().find((x) => x.date === t), late = s && status(s).done;
    const opt = (n, v, b, sub, on) => `<label><input type="radio" name="${n}" value="${v}" ${on ? "checked" : ""}><span>${b}${sub ? `<small>${sub}</small>` : ""}</span></label>`;
    sheet.innerHTML = `<form class="sheet" id="careform"><div class="row apart"><h2 id="sheet-title">Not feeling well</h2><button class="quiet" type="button" data-close>Close</button></div>
      <fieldset><legend>What is it?</legend><div class="pick tall">${opt("how", "tired", "Tired or sore", "Runs get short and easy", true)}${opt("how", "cold", "A head cold", "Runs get short and easy")}${opt("how", "ill", "Fever, chest or stomach", "Full rest, then an easy return")}</div></fieldset>
      <fieldset><legend>For how long?</legend><div class="pick">${opt("span", "day", late ? "Just tomorrow" : "Just today", "", true)}${opt("span", "week", "Rest of the week")}</div></fieldset>
      <div class="stack"><h3>What changes</h3><ul class="steps" id="carelist"></ul></div>
      <p class="dim">Pain that changes how you run needs rest and a physio or doctor. Chest pain, trouble breathing or fainting needs a doctor right away.</p>
      <div class="row"><button class="go">Change my plan</button></div></form>`;
    const f = $("#careform", sheet), val = (n) => $(`[name=${n}]:checked`, f).value;
    const preview = () => {
      const { care, from } = toned(val("how"), val("span")), before = P.build(S.profile, S.start, S.moves), after = P.build(S.profile, S.start, S.moves, care);
      const rows = before.flatMap((w) => [...w.sessions, ...w.lifts]).filter((x) => x.date >= from && care[x.date] && x.type !== "race").sort((q, z) => (q.date < z.date ? -1 : 1)).map((x) => {
        const now = after.flatMap((w) => [...w.sessions, ...w.lifts]).find((q) => q.id === x.id), nm = x.type === "lift" ? "lifting" : x.title;
        return `<li><b>${wd(x.date)} ${P.day(x.date).getDate()}</b><span>${now ? (x.type === "lift" ? "Light lifting" : `${esc(now.title)}, not ${esc(nm)}`) : `Rest, no ${esc(nm)}`}</span></li>`;
      });
      $("#carelist", f).innerHTML = rows.join("") || `<li><b>Nothing</b><span>That day is already a rest day.</span></li>`;
    };
    f.onchange = preview; preview();
    f.onsubmit = (e) => { e.preventDefault(); S.care = toned(val("how"), val("span")).care; S.asked = t; save(); rebuild(); shut(); draw(); toast(`Your plan is toned down.${S.icuKey ? " Send it to your watch again to update it." : ""}`); };
    show();
  }

  const syncRow = () => `<div class="stack"><div class="row"><button type="button" data-act="sync">Get my latest runs</button><button type="button" data-act="push">Send next 7 days to my watch</button></div>
    <p class="small dim">${S.lastSync ? `Last updated ${new Date(S.lastSync).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.` : "Not updated yet."} Workouts go to your watch through intervals.icu.${S.joined ? ` ${esc(matchLine())}` : ""}</p>${blocked()}</div>`;
  const blocked = () => S.hidden ? `<p class="msg small">${plural(S.hidden, "run")} came from Strava, and Strava does not let intervals.icu share the details. Connect your watch straight to intervals.icu to fix this.</p>` : "";

  /** The week as seven columns; on a phone the same seven days stack. Each card says why. */
  function weekGrid(w) {
    let out = "";
    for (let i = 0; i < 7; i++) {
      const d = P.add(w.monday, i), old = d < S.start, s = !old && w.sessions.find((x) => x.date === d), l = w.lifts.find((x) => x.date === d);
      let card = `<p class="restday"><b>Rest</b><span class="dim small">${old ? "Before you started." : w.off.some((x) => x.date === d) ? "Off your plan while you get better." : "Your body gets stronger on days like this."}</span></p>`;
      if (s) {
        const st = status(s), word = st.done ? (st.mi ? `Done, ${mi1(st.mi)} mi` : "Done") : st.skipped ? "Skipped" : st.missed ? "Missed" : s.type === "race" ? "26.2 mi" : P.isReps(s.type) ? P.durText(s.min) : `about ${about(s)} mi`;
        card = `<button type="button" class="ses${st.done ? " ok" : ""}${st.skipped || st.missed ? " off" : ""}" style="--c:${own(s)}" data-open="${s.id}"><span class="small dim">${esc(P.TYPES[s.type].label)}</span><b>${esc(P.isReps(s.type) ? s.title.replace(" reps", "") : s.type === "race" ? "NYC Marathon" : P.durText(s.min))}</b>${bars(s, true)}<span class="small meta">${word}</span><span class="small why">${esc(s.why)}</span></button>`;
      }
      out += `<div class="col${d === today() ? " now" : ""}"><p class="dn"><b>${wd(d)}</b> <span class="dim">${P.day(d).getDate()}</span></p><div class="stack">${card}${l ? `<button type="button" class="lift${lifted(l) ? " ok" : ""}" data-open="${l.id}">${ICON}<span><b>${lifted(l) ? "Lifted" : "Lift"}</b><span class="dim small">${esc(l.title)}</span></span></button>` : ""}</div></div>`;
    }
    return `<div class="cols">${out}</div>`;
  }

  // ---------- calendar ----------
  function calendar() {
    if (!calWeek || !weeks.some((w) => w.monday === calWeek)) calWeek = (weekOf(today()) || weeks[today() > P.RACE ? weeks.length - 1 : 0]).monday;
    const i = weeks.findIndex((w) => w.monday === calWeek), w = weeks[i];
    const block = weeks.filter((x) => x.kind === "block");
    const top = Math.max(...block.map((x) => x.minutes));
    const cur = P.monday(today());
    return `<div class="wrap">${head(`${md(w.monday)} – ${md(P.add(w.monday, 6))}`, where(w))}
      <div class="row apart"><p>${esc(w.race ? "Everything short. Sleep, eat and stay off your feet." : w.say)} <span class="dim">${w.race ? "Race on Sunday." : `${P.durText(w.minutes)}, about ${plural(Math.round(w.sessions.reduce((q, s) => q + P.miles(s, pace), 0)), "mile")}.`}</span></p>
        <div class="row"><button type="button" data-week="${i - 1}" ${i ? "" : "disabled"}>Earlier</button><button type="button" data-week="now">This week</button><button type="button" data-week="${i + 1}" ${i < weeks.length - 1 ? "" : "disabled"}>Later</button></div></div>
      ${weekGrid(w)}
      <section class="card"><h2>All 18 weeks</h2><p class="dim">Taller means more running. Every fourth week drops so you can recover. Tap a week to see it.</p>
        <div class="block">${block.map((x) => { const wi = weeks.indexOf(x), miles = Math.round(x.sessions.reduce((a, s) => a + P.miles(s, pace), 0));
          return `<button type="button" data-week="${wi}" class="${x.down ? "down " : ""}${x.monday === cur ? "now " : ""}${x.race ? "race " : ""}${x === w ? "on" : ""}" aria-label="Week ${x.n}, ${md(x.monday)}, ${x.race ? "race week" : `about ${miles} miles`}"><i style="height:${x.race ? 100 : Math.round(x.minutes / top * 82)}%"></i><span>${x.n}</span></button>`; }).join("")}</div></section>
    </div>`;
  }

  // ---------- sessions ----------
  const WHY = {
    easy: ["easy", "Easy running builds most of your endurance and lets you recover for the rep days. If it feels too slow, it is right."],
    short: ["short", "Short reps give you a lot of good running without wearing you out."],
    medium: ["medium", "Medium reps teach you to hold a strong pace for longer."],
    long: ["long", "Long reps are the closest to marathon effort, so they matter most as the race gets near."],
    longrun: ["easy", "The long run gets your legs, stomach and head ready for hours on your feet. Some have a race pace part near the end."],
    race: ["race", "Your marathon pace. You practise it inside some long runs, never on its own day."],
  };
  function sessions() {
    const t = today();
    const kind = (k) => {
      const [pk, why] = WHY[k];
      const s = allSessions().find((x) => x.date >= t && (k === "race" ? x.racePart : x.type === k)) || allSessions().find((x) => (k === "race" ? x.racePart : x.type === k));
      return `<section class="card kind" style="--c:${k === "race" ? "var(--race)" : own({ type: k })}"><h2>${k === "race" ? "Race pace" : P.TYPES[k].label}</h2>${s ? bars(s) : ""}
        <p class="num pace">${P.paceText(pace[pk])} <small>per mile</small></p>
        <p>${esc(why)}</p><p><b>How it should feel:</b> ${esc(k === "race" ? "Easy at first, honest work by the end." : P.TYPES[k].feel)}</p>
        ${s ? `<div><button type="button" data-open="${s.id}">${s.date >= t ? "Next" : "Example"}: ${md(s.date)}, ${esc(s.title)}</button></div>` : ""}</section>`;
    };
    return `<div class="wrap">${head("Sessions", "Six kinds of run and two kinds of lifting. This way of training is called Norwegian singles.")}
      <section class="card tint"><h2>Finish every rep day able to do two more</h2><p>That is the whole idea: one run a day, up to two days a week of reps at a pace you control, and everything else easy. If you are racing the reps, slow down.</p></section>
      <div class="kinds">${["easy", "longrun", "short", "medium", "long", "race"].map(kind).join("")}</div>
      ${liftCard(t)}
      <section class="card"><h2>When life gets in the way</h2><ul class="steps">
        <li><b>Missed one</b><span>Skip it and carry on. Never squeeze two workouts into one day to catch up.</span></li>
        <li><b>Bad day</b><span>Open the workout and move it, or do the time as an easy run.</span></li>
        <li><b>Hot or hilly</b><span>Ignore the pace. Go by how it should feel.</span></li>
        <li><b>Sick or sore</b><span>Tell the app and it tones your plan down. Pain that changes how you run needs a doctor or physio.</span></li></ul><div><button type="button" data-act="unwell">Not feeling well</button></div></section></div>`;
  }

  function liftCard(t) {
    const all = allLifts(), two = [0, 1].map((n) => all.find((x) => x.n === n && x.date >= t && !x.light) || all.find((x) => x.n === n)).filter(Boolean);
    return two.length ? `<section class="card"><h2>Lifting</h2><p>It goes on rep days, after the run, so your easy days stay easy. If you already have lifts you like, do those and mark them done.</p>
      <div class="two">${two.map((x) => `<div class="stack"><h3>${esc(x.title)}</h3><ul class="steps wide">${x.moves.map(([m, q]) => `<li><span>${m}</span><b>${q}</b></li>`).join("")}</ul></div>`).join("")}</div><p class="dim">${P.TYPES.lift.feel}</p></section>` : "";
  }

  // ---------- log ----------
  function log() {
    const list = runs(), cur = P.monday(today());
    const past = weeks.filter((w) => w.monday <= cur).slice(-8).reverse();
    const rows = past.map((w) => {
      const mi = sum(inWeek(list, w.monday), "mi"), plan = w.sessions.reduce((a, s) => a + P.miles(s, pace), 0);
      return { w, mi, plan };
    });
    const last4 = list.filter((r) => r.date > P.add(today(), -28));
    const FEEL = { easy: "Felt easy", right: "Felt right", hard: "Too hard" };
    const items = list.slice(0, 60).map((r) => {
      const s = allSessions().find((x) => x.date === r.date), main = s && (r.sid === s.id || runOn(r.date) === S.acts.find((a) => a.id === r.id)), l = main ? S.log[s.id] || {} : {};
      const inner = `<span class="d">${wd(r.date)}<span>${md(r.date)}</span></span><span class="t"><b>${esc(main ? s.title : r.name || "Run")}</b><span class="small dim">${esc([r.min ? P.durText(Math.round(r.min)) : "", r.mi && r.min ? `${P.mmss(r.min * 60 / r.mi)} per mile` : "", r.hr ? `${Math.round(r.hr)} bpm` : "", l.feel ? FEEL[l.feel] : ""].filter(Boolean).join(", "))}</span>${l.note ? `<span class="small" style="display:block">${esc(l.note)}</span>` : ""}</span>${main ? bars(s, true) : "<span></span>"}<span class="s ok">${r.mi ? mi1(r.mi) + " mi" : ""}</span>`;
      return main ? `<button type="button" class="day" data-open="${s.id}">${inner}</button>` : `<div class="day">${inner}</div>`;
    }).join("");
    return `<div class="wrap">${head("Log", "What you have done so far")}<section class="card">${S.icuKey ? syncRow() : `<p>Open any workout and mark it done, or connect intervals.icu and it fills in by itself.</p><div><button type="button" data-act="connect">Connect intervals.icu</button></div>`}</section>
      <section class="card"><h2>Last four weeks</h2><dl class="nums four">${stat("Runs", last4.length)}${stat("Miles", mi1(sum(last4, "mi")))}${stat("Time", P.durText(Math.round(sum(last4, "min"))))}${stat("Lifts", allLifts().filter((x) => lifted(x) && x.date > P.add(today(), -28)).length)}</dl></section>
      <section class="card"><h2>Weeks against the plan</h2><div class="hist">${rows.map(({ w, mi, plan }) => {
        const by = [...Array(7)].map((_, k) => sum(list.filter((r) => r.date === P.add(w.monday, k)), "min")), hi = Math.max(1, ...by);
        return `<div><span>${md(w.monday)}</span><span class="bar"><i style="width:${Math.min(100, plan ? mi / plan * 100 : 0)}%"></i></span><span>${mi1(mi)} of ${Math.round(plan)} mi</span><span class="days" aria-hidden="true">${by.map((m, k) => { const x = w.sessions.find((q) => q.date === P.add(w.monday, k)); return `<i style="height:${m ? Math.max(14, m / hi * 100) : 6}%${m && x ? `;background:${own(x)}` : ""}"></i>`; }).join("")}</span></div>`; }).join("")}</div></section>
      <section class="card"><h2>Every run</h2>${items ? `<div class="week">${items}</div>` : `<p class="dim">Your first run will show up here.</p>`}</section></div>`;
  }

  // ---------- one workout ----------
  const sheet = $("#sheet"), phone = matchMedia("(max-width: 860px)");
  let leaving = null;
  const hidden = () => (phone.matches ? { transform: "translateY(100%)", opacity: 1 } : { transform: "scale(.96)", opacity: 0 });
  function show() {
    if (leaving) { leaving.cancel(); leaving = null; }
    if (!sheet.open) { sheet.showModal(); if (moving() && sheet.animate) sheet.animate([hidden(), { transform: "none", opacity: 1 }], { duration: phone.matches ? 380 : 200, easing: phone.matches ? DRAWER : OUT }); }
    sheet.scrollTop = 0;
    if (!$(".grab", sheet)) sheet.firstElementChild.insertAdjacentHTML("afterbegin", '<div class="grab"></div>');
  }
  function shut(from) {
    if (!sheet.open || leaving) return;
    if (!moving() || !sheet.animate) { sheet.close(); return; }
    const a = leaving = sheet.animate([{ transform: from || "none", opacity: 1 }, hidden()], { duration: phone.matches ? 240 : 140, easing: OUT, fill: "forwards" });
    const end = () => { if (leaving !== a) return; leaving = null; sheet.close(); a.cancel(); };
    a.onfinish = end; setTimeout(end, 400);
  }
  // Pull the sheet down by its handle to close it, as on any phone app.
  let grab = null;
  sheet.addEventListener("pointerdown", (e) => { if (e.target.closest(".grab")) { grab = { y: e.clientY, t: performance.now(), d: 0 }; e.target.setPointerCapture(e.pointerId); } });
  sheet.addEventListener("pointermove", (e) => { if (grab) { grab.d = Math.max(0, e.clientY - grab.y); sheet.style.transform = `translateY(${grab.d}px)`; } });
  const drop = () => { if (!grab) return; const { d, t } = grab, fast = d / (performance.now() - t) > 0.4; grab = null; sheet.style.transform = "";
    if (d > 120 || (d > 24 && fast)) shut(`translateY(${d}px)`); else if (d && moving()) sheet.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 260, easing: DRAWER }); };
  sheet.addEventListener("pointerup", drop); sheet.addEventListener("pointercancel", drop);
  function openLift(id) {
    const x = allLifts().find((q) => q.id === id); if (!x) return;
    const w = weekOf(x.date), done = lifted(x), mine = (S.log[id] || {}).done;
    const free = [...Array(7)].map((_, i) => P.add(w.monday, i)).filter((d) => d >= S.start), hard = (d) => w.sessions.some((s) => s.date === P.add(d, 1) && s.type === "longrun");
    sheet.innerHTML = `<div class="sheet"><div class="row apart"><p class="dim">${fmt(x.date, { weekday: "long", month: "long", day: "numeric" })}</p><button class="quiet" type="button" data-close>Close</button></div>
      <div class="stack"><h2 id="sheet-title" class="big">${esc(x.title)}</h2><p class="dim">Lifting. About ${x.min} min${x.light ? ", light" : ""}.</p></div>
      <p><b>Why:</b> ${esc(x.why)}</p><ul class="steps wide">${x.moves.map(([m, q]) => `<li><span>${m}</span><b>${q}</b></li>`).join("")}</ul>
      <p><b>How it should feel:</b> ${P.TYPES.lift.feel} Your own lifts are fine too.</p>
      ${x.date <= today() ? `<div class="row">${!done ? `<button class="go" type="button" data-act="liftdone" data-id="${id}">Mark it done</button>` : mine ? `<button type="button" data-act="undo" data-id="${id}">Not done after all</button>` : `<p class="msg">Done. From intervals.icu.</p>`}</div>` : ""}
      ${done ? "" : `<div><label for="move">Move to another day this week</label><select id="move">${free.map((d) => `<option value="${d}" ${d === x.date ? "selected" : ""} ${S.care[d] === "rest" || w.lifts.some((q) => q !== x && q.date === d) ? "disabled" : ""}>${fmt(d, { weekday: "long" })}${hard(d) ? " (day before your long run)" : ""}</option>`).join("")}</select></div>`}</div>`;
    const m = $("#move", sheet);
    if (m) m.onchange = () => { if (id === "lift-" + m.value) delete S.moves[id]; else S.moves[id] = m.value; save(); rebuild(); shut(); draw(); toast(`Moved to ${fmt(m.value, { weekday: "long" })}.`); };
    show();
  }
  function openSession(id) {
    if (id.startsWith("lift-")) return openLift(id);
    const s = find(id); if (!s) return;
    const st = status(s), l = S.log[id] || {}, w = weekOf(s.date);
    const free = w ? [...Array(7)].map((_, i) => P.add(w.monday, i)).filter((d) => d >= S.start) : [];
    const canMove = s.type !== "race" && !st.done;
    const opt = (v, t) => `<label><input type="radio" name="feel" value="${v}" ${l.feel === v ? "checked" : ""}><span>${t}</span></label>`;
    sheet.innerHTML = `<div class="sheet"><div class="row apart"><p class="dim">${fmt(s.date, { weekday: "long", month: "long", day: "numeric" })}</p><button class="quiet" type="button" data-close>Close</button></div>
      <div class="stack"><h2 id="sheet-title" class="big">${esc(s.title)}</h2><p class="dim">${s.type === "race" ? "" : P.TYPES[s.type].label + ". "}${size(s)}.</p></div>
      <p><b>Why:</b> ${esc(s.why)}</p>
      ${bars(s)}${steps(s)}
      <p><b>How it should feel:</b> ${esc(P.TYPES[s.type].feel)}${P.isReps(s.type) ? " Stop with two more reps in you." : ""}</p>
      ${s.min >= 90 ? `<p><b>Bring food and water:</b> a gel or chews about every 30 to 40 minutes. Practise with what you will use on race day.</p>` : ""}
      ${st.synced ? `<p class="msg"><b>Done.</b> ${P.durText(Math.round(st.min))}${st.mi ? `, ${mi1(st.mi)} miles` : ""}${st.hr ? `, ${Math.round(st.hr)} bpm average` : ""}. From intervals.icu.</p>` : ""}
      ${s.date <= today() ? `<form class="form" id="logform" novalidate>
        <h3>${st.done ? "How did it go?" : "Mark it done"}</h3>
        ${st.synced ? "" : `<div class="half"><div><label for="lmin">Minutes</label><input id="lmin" inputmode="decimal" value="${esc(l.min || s.min || "")}"></div><div><label for="lmi">Miles</label><input id="lmi" inputmode="decimal" placeholder="Optional" value="${esc(l.mi || "")}"></div></div>`}
        <fieldset><legend>It felt</legend><div class="pick">${opt("easy", "Easy")}${opt("right", "Right")}${opt("hard", "Too hard")}</div></fieldset>
        <div><label for="lnote">Note</label><input id="lnote" maxlength="200" placeholder="Optional" value="${esc(l.note || "")}"></div>
        <p class="msg bad" id="lerr" hidden></p>
        <div class="row"><button class="go">Save</button>${st.done && !st.synced ? `<button type="button" data-act="undo" data-id="${id}">Not done after all</button>` : !st.done ? `<button type="button" data-act="${st.skipped ? "unskip" : "skip"}" data-id="${id}">${st.skipped ? "Undo skip" : "I skipped it"}</button>` : ""}</div></form>` : ""}
      ${canMove ? `<div><label for="move">Move to another day this week</label><select id="move" data-id="${id}">${free.map((d) => { const o = w.sessions.find((x) => x.date === d && x.id !== id); return `<option value="${d}" ${d === s.date ? "selected" : ""} ${S.care[d] === "rest" || (o && (o.type === "race" || status(o).done)) ? "disabled" : ""}>${fmt(d, { weekday: "long" })}${d === s.date ? "" : o ? ` (swap with ${esc(o.title)})` : " (rest day)"}</option>`; }).join("")}</select></div>` : ""}</div>`;
    const f = $("#logform", sheet);
    if (f) f.onsubmit = (e) => {
      e.preventDefault();
      const feel = $("[name=feel]:checked", f)?.value, note = $("#lnote", f).value.trim();
      const out = { ...l, feel, note, skipped: false };
      if (!st.synced) {
        const min = parseFloat($("#lmin", f).value), raw = $("#lmi", f).value.trim(), mi = raw ? parseFloat(raw) : null;
        const bad = !(min > 0 && min < 900) ? "Enter your minutes as a number, like 45." : raw && !(mi > 0 && mi < 100) ? "Enter miles as a number, like 4.2, or leave it empty." : "";
        if (bad) { const e2 = $("#lerr", f); e2.textContent = bad; e2.hidden = false; return; }
        Object.assign(out, { done: true, min, mi });
      }
      const was = mood(), had = st.done; talk = 0; S.log[id] = out; save(); shut(); draw(); if (!had) party(); toast(mood() > was ? `Saved. ${S.capy} is happier.` : "Saved");
    };
    const m = $("#move", sheet);
    if (m) m.onchange = () => {
      const other = w.sessions.find((x) => x.date === m.value && x.id !== id), from = s.date, put = (sid, d) => { if (sid === d) delete S.moves[sid]; else S.moves[sid] = d; };
      put(id, m.value); if (other) put(other.id, from);
      save(); rebuild(); draw(); shut();
      const hard = (x) => P.isReps(x.type) || x.type === "longrun", hs = weekOf(m.value).sessions.filter(hard).map((x) => x.date).sort();
      const close = hs.some((d, i) => i && P.between(hs[i - 1], d) < 2);
      toast(close ? "Moved. Two harder days are now back to back, so keep the first one gentle." : `Moved to ${fmt(m.value, { weekday: "long" })}${S.icuKey ? ". Send to your watch again to update it." : ""}`);
    };
    show();
  }
  sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest("[data-close]")) shut(); });

  // ---------- intervals.icu ----------
  async function icu(path, opt) {
    let r;
    try {
      r = await fetch(`https://intervals.icu/api/v1/athlete/0/${path}`, { ...opt, headers: { Authorization: "Basic " + btoa("API_KEY:" + S.icuKey), ...(opt && opt.body ? { "Content-Type": "application/json" } : {}) } });
    } catch { throw new Error("Could not reach intervals.icu. Check your internet and try again."); }
    if (r.status === 401 || r.status === 403) throw new Error("intervals.icu did not accept the key. Copy it again from the bottom of its Settings page.");
    if (!r.ok) throw new Error(`intervals.icu had a problem (${r.status}). Try again in a minute.`);
    return r.status === 204 ? null : r.json().catch(() => null);
  }
  async function pull() {
    const oldest = P.add(S.start < today() ? S.start : today(), -28);
    const list = await icu(`activities?oldest=${oldest}&newest=${P.add(today(), 1)}`);
    if (!Array.isArray(list)) throw new Error("intervals.icu sent something unexpected. Try again in a minute.");
    // Runs that came through Strava arrive as empty shells with no type, distance or time.
    S.hidden = list.filter((a) => !a.type && !a.moving_time).length;
    S.acts = list.filter((a) => /run/i.test(a.type || "") && a.start_date_local && a.moving_time > 0).map((a) => ({
      id: String(a.id), date: String(a.start_date_local).slice(0, 10), name: String(a.name || "Run"), min: a.moving_time / 60,
      mi: a.distance > 0 ? a.distance / 1609.344 : null, hr: a.average_heartrate || null,
    }));
    S.liftDays = list.filter((a) => /weight|strength/i.test(a.type || "") && a.start_date_local).map((a) => String(a.start_date_local).slice(0, 10));
    S.lastSync = Date.now(); write();
    return S.acts.length;
  }
  async function push() {
    const from = today(), to = P.add(from, 6);
    const events = P.icuEvents(weeks, pace, from, to).filter((e) => { const s = find(e.external_id.slice(P.TAG.length)); return !status(s).done && !status(s).skipped; });
    const made = events.length ? await icu("events/bulk?upsert=true", { method: "POST", body: JSON.stringify(events) }) : [];
    if (!Array.isArray(made)) throw new Error("intervals.icu did not confirm the workouts. Check its calendar before you try again.");
    // Clear out this app's own older copies in the same days. Nothing else in her calendar is touched.
    const keep = new Set(made.map((e) => e.id));
    const there = await icu(`events?oldest=${from}&newest=${to}`) || [];
    for (const e of there) {
      if (e.category === "WORKOUT" && String(e.external_id || "").startsWith(P.TAG) && !keep.has(e.id)) await icu(`events/${e.id}`, { method: "DELETE" });
    }
    return events.length;
  }
  let busy = false;
  async function run(job, btn, ok) {
    if (busy) return; busy = true;
    const old = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = "Working…"; }
    try { const n = await job(); busy = false; draw(); toast(ok(n)); return true; }
    catch (e) { busy = false; if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = old; } toast(e.message); return false; }
  }

  // ---------- the shared copy ----------
  // It lives in her own intervals.icu account as one note on January 1, 2026, out of the way of her plan.
  const SHELF = "2026-01-01", NOTE = "kontra-shared-copy";
  async function zip(bytes, way) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(way)).arrayBuffer()); }
  async function pack(doc) {
    let b = new TextEncoder().encode(JSON.stringify(doc)), kind = "j";
    if (window.CompressionStream) { b = await zip(b, new CompressionStream("gzip")); kind = "z"; }
    let t = ""; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
    return `Kontra keeps two phones matched with this note. Please leave it here.\n\nKONTRA1:${kind}:${btoa(t)}`;
  }
  async function unpack(text) {
    const m = /KONTRA1:([jz]):([A-Za-z0-9+/=]+)/.exec(text || ""); if (!m) return null;
    try {
      let b = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)); if (m[1] === "z") b = await zip(b, new DecompressionStream("gzip"));
      const d = JSON.parse(new TextDecoder().decode(b)), out = {};
      for (const k in d) if (Array.isArray(d[k]) && d[k][0] > 0) out[k] = [d[k][0], d[k][1] ?? null];
      return out;
    } catch { return null; }
  }
  let matching = false, again = false, clash = null, late = false, oops = "", quiet = 0, timer = 0;
  /** Reads the shared copy, merges it with this phone, and writes it back if anything is new.
      Says "none", "clash", "joined" or "ok". */
  async function match(leaving) {
    if (!S.icuKey || clash) return clash ? "clash" : "none";
    if (matching) { again = true; return "ok"; }
    matching = true; clearTimeout(timer); timer = 0;
    try {
      const key = S.icuKey, list = await icu(`events?oldest=${SHELF}&newest=${SHELF}`);
      if (!Array.isArray(list)) throw new Error("intervals.icu sent something unexpected. Try again in a minute.");
      const notes = list.filter((e) => e.category === "NOTE" && (e.external_id === NOTE || /KONTRA1:/.test(e.description || ""))).sort((x, y) => x.id - y.id);
      let there = {}; for (const n of notes) there = merge(there, await unpack(n.description) || {});
      if (key !== S.icuKey) return "none";
      const found = goodProfile(there.profile && there.profile[1]);
      if (notes.length && !found && !S.joined) throw new Error("The shared copy could not be read. Update the app on both phones and try again.");
      let news = false, how = "ok";
      if (!S.joined) {
        if (!found && !S.ready) return "none";
        if (found) {
          const here = flat(), touched = S.ready && Object.keys(here).some((k) => k.includes(":"));
          if (touched) { stamp(); const m = merge(S.doc, there); if (!alike(m, there)) { clash = there; draw(); scrollTo(0, 0); return "clash"; } }
          apply(there); S.ready = true; news = true; how = "joined";
        }
        S.joined = true;
      }
      stamp();
      const m = merge(S.doc, there);
      if (!alike(m, S.doc)) { apply(m); news = true; }
      write();
      if (news) { rebuild(); if (how === "ok") refresh(); }
      if (!alike(m, there) || notes.length !== 1) {
        const text = await pack(m), body = JSON.stringify({ category: "NOTE", start_date_local: `${SHELF}T00:00:00`, name: "Kontra shared copy", description: text, external_id: NOTE });
        const opt = { method: notes.length ? "PUT" : "POST", body, keepalive: !!leaving && body.length < 6e4 };
        const back = await icu(notes.length ? `events/${notes[0].id}` : "events", opt);
        // Trust it only if the whole note came back; a cut-off copy must never look like success.
        const whole = (e) => !!e && (e.description || "").includes(text.slice(text.indexOf("KONTRA1:"))), id = back && back.id;
        if (!whole(back) && !(id && whole(await icu(`events/${id}`)))) throw new Error("intervals.icu did not keep the whole shared copy. Your plan is safe on this phone.");
        for (const n of notes.slice(1)) await icu(`events/${n.id}`, { method: "DELETE" });
      }
      S.matched = Date.now(); oops = ""; quiet = 0; write();
      return how;
    } catch (e) { oops = e.message; quiet = Date.now() + 12e4; throw e; }
    finally { matching = false; if (again) { again = false; later(); } }
  }
  /** A moment after a change, so several quick changes go together. */
  function later() { if (!S.joined || !S.icuKey) return; clearTimeout(timer); timer = setTimeout(() => match().catch(() => {}), 1200); }
  /** Show what the other phone changed, but never while she is in the middle of something. */
  function refresh() { if (sheet.open || tab === "settings") { late = true; return; } late = false; draw(); }
  sheet.addEventListener("close", () => { if (late) refresh(); });
  addEventListener("online", () => { if (S.joined) match().catch(() => {}); });
  setInterval(() => { if (S.joined && S.icuKey && !document.hidden && Date.now() > quiet) match().catch(() => {}); }, 20000);
  function clashCard() {
    const n = logged(clash), h = Object.values(S.log).filter((l) => l.done).length;
    return `<div class="wrap clash"><section class="card"><h2>There are two plans. Which one should both phones use?</h2><p>The one you pick replaces the other on both phones.</p>
      <div class="row"><button class="go" type="button" data-act="useshared">The shared plan (${n} logged)</button><button type="button" data-act="usemine">This phone's plan (${h} logged)</button></div></section></div>`;
  }
  const matchLine = () => (oops ? `The phones could not match just now. ${oops}` : S.matched ? `Phones matched ${new Date(S.matched).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.` : "");

  // ---------- setting up ----------
  const DISTS = [["5k", "5K"], ["10k", "10K"], ["half", "Half"], ["full", "Marathon"]];
  function runnerForm(p) {
    const h = Math.floor(p.raceSec / 3600), m = Math.floor(p.raceSec % 3600 / 60), s = p.raceSec % 60;
    const pick = (name, list, v) => `<div class="pick">${list.map(([a, b]) => `<label><input type="radio" name="${name}" value="${a}" ${String(v) === String(a) ? "checked" : ""}><span>${b}</span></label>`).join("")}</div>`;
    return `<fieldset><legend>Your most recent race</legend>${pick("dist", DISTS, p.raceDist)}</fieldset>
      <div><label for="rtime">Finish time</label><input id="rtime" inputmode="text" autocomplete="off" value="${h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`}"><p class="small dim" style="margin-top:6px">Hours, minutes, seconds, like 2:05:00. This sets every pace in the plan.</p></div>
      <fieldset><legend>How much do you run in a normal week now?</legend>${pick("level", [["low", "Under 15 miles"], ["mid", "15 to 25 miles"], ["high", "Over 25 miles"]], p.level)}</fieldset>
      <fieldset><legend>Days you want to run</legend>${pick("days", [[4, "4 days"], [5, "5 days"], [6, "6 days"]], p.days)}</fieldset>
      <fieldset><legend>Long run on</legend>${pick("longday", [["sat", "Saturday"], ["sun", "Sunday"]], p.longDay)}</fieldset>
      <fieldset><legend>Days you want to lift</legend>${pick("lifts", [[0, "None"], [1, "1 day"], [2, "2 days"]], p.lifts)}</fieldset>
      <p class="msg bad" id="ferr" hidden></p>`;
  }
  function readRunner(f) {
    const err = (t) => { const e = $("#ferr", f); e.textContent = t; e.hidden = false; e.scrollIntoView({ block: "center" }); return null; };
    const v = (n) => $(`[name=${n}]:checked`, f)?.value;
    const bits = $("#rtime", f).value.trim().split(":").map((x) => (/^\d+$/.test(x) ? +x : NaN));
    if (bits.length < 2 || bits.length > 3 || bits.some(isNaN) || bits.slice(1).some((x) => x > 59)) return err("Write the time like 2:05:00.");
    const dist = v("dist");
    let sec = bits.length === 3 ? bits[0] * 3600 + bits[1] * 60 + bits[2] : bits[0] * 60 + bits[1];
    // "2:05" for a half can only mean hours and minutes.
    if (bits.length === 2 && sec / P.DIST[dist] < 200) sec *= 60;
    const per = sec / P.DIST[dist];
    if (per < 240 || per > 1200) return err("That time does not match the distance. Check both.");
    const changed = sec !== S.profile.raceSec || dist !== S.profile.raceDist;
    return { ...S.profile, raceDist: dist, raceSec: sec, level: v("level"), days: +v("days"), longDay: v("longday"), lifts: +v("lifts"), repAdj: changed ? 0 : S.profile.repAdj };
  }
  const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`;
  const icuSteps = () => `<ol class="do">
      <li><div><b>Make a free account</b>Go to ${link("https://intervals.icu", "intervals.icu")} and sign up.</div></li>
      <li><div><b>Connect your watch, not Strava</b>In intervals.icu, open Settings and connect Garmin, Coros, Polar, Suunto or whatever you wear. Runs that arrive through Strava are locked and will not show up here.</div></li>
      <li><div><b>Turn on workouts for your watch</b>In the same place, tick "Upload planned workouts". This puts each day's run on your wrist. Not every brand has it.</div></li>
      <li><div><b>Set your threshold pace</b>In Settings, under Run, set threshold pace to <b style="display:inline">${P.mmss(pace.threshold)} per mile</b>.</div></li>
      <li><div><b>Copy your API key</b>It is at the bottom of the Settings page, under Developer Settings. Paste it here. It is like a password, so do not share it.</div></li></ol>
    <div><label for="ikey">API key</label><input id="ikey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.icuKey)}"><p class="small dim" style="margin-top:6px">Saved on this phone only, and sent only to intervals.icu. Your plan and log are also kept in that account, so a second phone can match.</p></div>
    <p class="msg bad" id="kerr" hidden></p>`;
  const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  let joining = false;
  const joinForm = () => `<form class="form card" id="keyform" novalidate><h2>Match another phone</h2><p>Use this if the app is already set up on another phone. Both will show the same plan, runs, lifts and changes.</p>
    <ol class="do"><li><div><b>Connect the first phone</b>On that phone, open Settings and connect intervals.icu.</div></li><li><div><b>Paste the same API key here</b>It is at the bottom of the intervals.icu Settings page. It opens the whole intervals.icu account, so only use it on a phone you both trust.</div></li></ol>
    <div><label for="ikey">API key</label><input id="ikey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"></div><p class="msg bad" id="kerr" hidden></p>
    <div class="row"><button class="go">Match phones</button><button type="button" data-act="back">Back</button></div></form>`;
  function welcome() {
    const dots = `<p class="dim dots">Step ${step + 1} of 4</p>`;
    const bodies = [
      () => `<div class="form card"><h2>Welcome</h2><p>This is your plan for the New York City Marathon on November 7, 2027. Each day it tells you one thing to run and how it should feel.</p>
        ${installed() ? `<p class="msg">You opened this from your home screen, so you are ready to go.</p>` : `<ol class="do"><li><div><b>Put it on your home screen first</b>On iPhone: open this page in Safari, tap Share, then Add to Home Screen. On Android: open the menu in Chrome, then Add to Home screen.</div></li><li><div><b>Open it from there</b>On iPhone, the home screen app keeps its own data. Setting up in the browser means doing it twice.</div></li></ol>`}
        <div class="row"><button class="go" type="button" data-act="next">${installed() ? "Start" : "Continue"}</button><button type="button" data-act="join">Match another phone</button><button type="button" data-act="restore">I have a backup</button></div></div>`,
      () => `<form class="form card" id="runner" novalidate><h2>About your running</h2>${runnerForm(S.profile)}<div class="row"><button class="go">Continue</button><button type="button" data-act="back">Back</button></div></form>`,
      () => `<form class="form card" id="keyform" novalidate><h2>Connect intervals.icu</h2><p>It passes your runs from your watch to this app, and your workouts from this app to your watch.</p>${icuSteps()}<div class="row"><button class="go">Connect</button><button type="button" data-act="next">Do this later</button><button type="button" data-act="back">Back</button></div></form>`,
      () => { const w = weeks.find((x) => x.sessions.length >= 3) || weeks[0]; return `<div class="form card"><h2>You are set</h2><p>These paces come from your race time. They will feel slower than you expect, and that is on purpose.</p>
        <ul class="steps"><li><b>Easy</b><span>${P.paceText(pace.easy)} per mile, or slower</span></li><li><b>Reps</b><span>${P.mmss(pace.short[0])}–${P.mmss(pace.long[1])} per mile. Shorter reps are a little faster.</span></li><li><b>Race pace</b><span>${P.paceText(pace.race)} per mile</span></li></ul>
        <h3>Your week looks like this</h3><ul class="steps">${w.sessions.map((s) => `<li><b>${fmt(s.date, { weekday: "long" })}</b><span>${esc(s.title)}${w.lifts.some((x) => x.date === s.date) ? ", then lifting" : ""}</span></li>`).join("")}</ul>
        <p class="dim">New to this much running, hurt, pregnant or managing a health condition? Check with your doctor before you start.</p>
        <div class="row"><button class="go" type="button" data-act="finish">Open my plan</button><button type="button" data-act="back">Back</button></div></div>`; },
    ];
    return `<div class="welcome"><div class="wrap"><div class="hello"><img src="logo.png" alt="" width="76" height="68"><div><p class="mark">KONTRA</p><p class="dim">New York City Marathon 2027</p></div></div>${joining ? joinForm() : dots + bodies[step]()}</div></div>`;
  }

  // ---------- settings ----------
  function settings() {
    return `<div class="wrap">${head("Settings")}
      <section class="card"><h2>Not feeling well?</h2>${toning() ? `<p>Your plan is toned down. ${careEnd()}</p><div><button type="button" data-act="better">${S.care[today()] === "rest" ? "I feel better" : "Back to the full plan"}</button></div>` : `<p>Tone down today or the rest of this week. Your plan picks up again by itself.</p><div><button type="button" data-act="unwell">Tone it down</button></div>`}
        <label class="check"><input type="checkbox" id="ask" ${S.ask ? "checked" : ""}><span>Ask how I feel each day I open the app</span></label></section><div class="two">
      <form class="form card" id="runner" novalidate><h2>Your running</h2><p class="dim">Update your race time whenever you race. The paces change with it.</p>${runnerForm(S.profile)}
        ${S.profile.repAdj ? `<div class="msg row apart"><span>Reps are slowed by ${S.profile.repAdj} seconds a mile.</span><button type="button" data-act="resetadj">Undo</button></div>` : ""}
        <div><button class="go">Save</button></div></form>
      <div class="sidecol"><form class="form card" id="keyform" novalidate><h2>intervals.icu</h2>${S.icuKey ? `<p>Connected. ${esc(matchLine())}</p><p>To match a second phone, open the app there, tap Match another phone, and paste this same key.</p>` : ""}${icuSteps()}<div class="row"><button class="go">${S.icuKey ? "Update key" : "Connect"}</button>${S.icuKey ? `<button type="button" data-act="disconnect">Disconnect</button>` : ""}</div></form>
      <form class="form card" id="capyform" novalidate><h2>Your capybara</h2><div><label for="cname">His name</label><input id="cname" maxlength="20" autocomplete="off" value="${esc(S.capy)}"></div><div><button>Save name</button></div>
        <fieldset id="motion"><legend>Animations</legend><div class="pick">${[["auto", "Match my phone"], ["on", "On"], ["off", "Off"]].map(([v, t]) => `<label><input type="radio" name="motion" value="${v}" ${S.motion === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset></form>
      <section class="form card"><h2>Backup</h2><p>Save a copy now and then, and before you change phones. Your API key is left out.</p><div class="row"><button type="button" data-act="backup">Save a backup</button><button type="button" data-act="restore">Restore a backup</button></div></section></div></div></div>`;
  }

  // ---------- backup ----------
  async function backup() {
    const name = `kontra-${today()}.json`, file = new File([JSON.stringify({ ...S, icuKey: "", doc: {}, joined: false, matched: null })], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function restore() {
    const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
    i.onchange = async () => {
      try {
        const d = JSON.parse(await i.files[0].text()), p = d.profile;
        if (d.v !== 1 || !/^\d{4}-\d\d-\d\d$/.test(d.start) || !P.DIST[p.raceDist] || !(p.raceSec > 0) || !["low", "mid", "high"].includes(p.level)) throw 0;
        if (S.ready && !confirm(S.joined ? "Replace everything on both phones with this backup?" : "Replace everything in the app with this backup?")) return;
        S = { ...fill(d), icuKey: S.icuKey, ready: true, doc: S.doc, joined: S.joined, matched: S.matched }; save(); rebuild(); go("home"); toast("Backup restored");
      } catch { toast("That file is not a Kontra backup."); }
    };
    i.click();
  }

  // ---------- drawing and clicks ----------
  const VIEWS = { home, today: todayView, calendar, sessions, log, settings };
  const NAV = [["home", "Home", '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>'],
    ["today", "Today", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'], ["calendar", "Calendar", '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'], ["sessions", "Sessions", '<path d="M2 12h4l2.5-6 4 13 3-9 2 2h4.5"/>'], ["log", "Log", '<path d="M4 6h16M4 12h16M4 18h10"/>']];
  function draw() {
    $("#top").hidden = !S.ready;
    const was = $(".ind")?.getBoundingClientRect();
    $("#tabs").innerHTML = NAV.map(([k, t, ic]) => `<button type="button" data-tab="${k}" ${k === tab ? 'aria-current="page"' : ""}>${k === tab ? '<span class="ind"></span>' : ""}<svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${t}</button>`).join("");
    const ind = $(".ind"), at = ind && ind.getBoundingClientRect();
    if (was && at && (was.x !== at.x || was.y !== at.y) && was.width && moving() && ind.animate) ind.animate([{ transform: `translate(${was.x - at.x}px,${was.y - at.y}px)` }, { transform: "none" }], { duration: 240, easing: OUT });
    document.documentElement.classList.toggle("move", moving());
    $("#gear").toggleAttribute("aria-current", tab === "settings");
    document.body.classList.toggle("in", S.ready);
    $("#main").innerHTML = (clash && S.ready ? clashCard() : "") + (S.ready ? VIEWS[tab]() : welcome());
    const r = $("#runner"); if (r) r.onsubmit = (e) => { e.preventDefault(); const p = readRunner(r); if (!p) return;
      const shape = p.days !== S.profile.days || p.longDay !== S.profile.longDay;
      S.profile = p; if (!S.start) S.start = today(); if (shape) S.moves = {}; save(); rebuild();
      if (S.ready) { draw(); toast("Saved. Your plan is updated."); } else { step = 2; draw(); scrollTo(0, 0); } };
    const cf = $("#capyform"); if (cf) cf.onsubmit = (e) => { e.preventDefault(); S.capy = $("#cname").value.trim() || "Capy"; save(); draw(); toast(`Say hi to ${S.capy}.`); };
    const mo = $("#motion"); if (mo) mo.onchange = (e) => { S.motion = e.target.value; save(); document.documentElement.classList.toggle("move", moving()); };
    const ask = $("#ask"); if (ask) ask.onchange = () => { S.ask = ask.checked; save(); };
    const k = $("#keyform"); if (k) k.onsubmit = async (e) => {
      e.preventDefault(); const v = $("#ikey", k).value.trim(), er = $("#kerr", k), old = S.icuKey, was = S.joined;
      if (!/^[\x21-\x7e]{8,}$/.test(v)) { er.textContent = "Paste the whole key from intervals.icu."; er.hidden = false; return; }
      if (v !== old) S.joined = false; clash = null; S.icuKey = v; if (!S.start) S.start = today();
      const btn = $(".go", k); btn.disabled = true; btn.textContent = "Checking…";
      try {
        const n = await pull(), fresh = !S.ready, how = await match().catch((x) => { if (joining) throw x; return "ok"; });
        if (joining && how === "none") throw new Error("There is no shared plan in that account yet. Connect intervals.icu on the first phone, then try again.");
        joining = false; if (how === "joined") { rebuild(); go("home"); toast("Matched. Both phones now show the same plan."); return; }
        save(); if (fresh) step = 3; draw(); scrollTo(0, 0); toast(`Connected. Found ${plural(n, "run")}.`);
      }
      catch (x) { S.icuKey = old; S.joined = was; if (joining) S.start = null; write(); er.textContent = x.message; er.hidden = false; btn.disabled = false; btn.textContent = joining ? "Match phones" : "Connect"; }
    };
  }
  function go(t) { tab = t; late = false; draw(); scrollTo(0, 0); enter(); }
  less.addEventListener?.("change", () => { if (!sheet.open && tab !== "settings") draw(); });
  const ACT = {
    next() { step++; draw(); scrollTo(0, 0); }, join() { joining = true; draw(); scrollTo(0, 0); }, back() { if (joining) joining = false; else step--; draw(); scrollTo(0, 0); },
    useshared() { apply(clash); clash = null; S.joined = true; write(); rebuild(); go("home"); match().catch(() => {}); toast("Matched. Both phones now show the shared plan."); },
    usemine() {
      const now = Date.now(); for (const k in clash) if (mine(k)) S.doc[k] = [Math.max(now, clash[k][0] + 1), null];
      const f = flat(); for (const k in f) S.doc[k] = [Math.max(now, (S.doc[k] ? S.doc[k][0] : 0) + 1), f[k]];
      clash = null; S.joined = true; write(); draw(); match().then(() => toast("Matched. Both phones now use this phone's plan."), (e) => toast(e.message));
    },
    finish() { S.ready = true; if (S.icuKey && !S.joined) match().catch(() => {}); save(); go("home"); party(); },
    pet(b) {
      const l = JSON.parse(b.dataset.lines); talk = (talk + 1) % l.length; const p = $("#line"); p.textContent = l[talk]; if (moving()) p.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: OUT });
      b.classList.remove("petted"); void b.offsetWidth; b.classList.add("petted");
    },
    motion(b) { S.motion = b.dataset.v; save(); seen.delete("home"); draw(); enter(); },
    good() { S.asked = today(); save(); draw(); }, unwell() { openCare(); },
    // From full rest she comes back through one easy day; from an easy day, straight to the plan.
    better() {
      const t = today(), rest = S.care[t] === "rest";
      S.care = Object.fromEntries(Object.entries(S.care).filter(([d]) => d < t)); if (rest) S.care[t] = "ease";
      S.asked = t; save(); rebuild(); draw(); toast(rest ? "Good. Today is easy, then the full plan is back." : "The full plan is back.");
    },
    liftdone(b) { const was = mood(); talk = 0; S.log[b.dataset.id] = { done: true }; save(); shut(); draw(); party(); toast(mood() > was ? `Lifting done. ${S.capy} is happier.` : "Lifting done"); },
    connect() { go("settings"); $("#keyform")?.scrollIntoView(); },
    sync(b) { run(async () => { const n = await pull(); await match().catch(() => {}); return n; }, b, (n) => oops ? "Your runs are up to date, but the phones could not match just now." : `Up to date. ${plural(n, "run")} found.`); },
    push(b) { run(push, b, (n) => (n ? `${plural(n, "workout")} sent to intervals.icu.` : "Nothing left to send in the next 7 days.")); },
    slow(b) { S.profile.repAdj = (S.profile.repAdj || 0) + 10; S.profile.adjAt = b.dataset.id; save(); rebuild(); draw(); toast("Your reps are now 10 seconds a mile slower."); },
    noslow(b) { S.profile.adjAt = b.dataset.id; save(); draw(); },
    resetadj() { S.profile.repAdj = 0; save(); rebuild(); draw(); },
    disconnect() { S.icuKey = ""; S.joined = false; S.matched = null; clash = null; oops = ""; write(); draw(); toast("Disconnected. This phone keeps what it has and stops matching."); },
    skip(b) { S.log[b.dataset.id] = { ...S.log[b.dataset.id], skipped: true, done: false }; save(); shut(); draw(); toast("Skipped. Carry on with the next one."); },
    unskip(b) { delete S.log[b.dataset.id].skipped; save(); openSession(b.dataset.id); draw(); },
    undo(b) { delete S.log[b.dataset.id]; save(); shut(); draw(); },
    backup, restore,
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.tab) go(d.tab); else if (b.id === "gear") go("settings"); else if (d.open) openSession(d.open);
    else if (d.week) { const old = calWeek; calWeek = d.week === "now" ? null : weeks[+d.week].monday; draw(); if (b.closest(".block")) scrollTo(0, 0);
      if (moving() && old && old !== calWeek) $(".cols").animate([{ opacity: 0, transform: `translateX(${old < calWeek ? 28 : -28}px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: OUT }); }
    else if (d.act) ACT[d.act](b);
  });
  let tt; function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), 5000); }

  // Opened again on a later day: show that day, and fetch new runs quietly.
  let shown = today();
  async function wake() {
    // Leaving with a change still waiting: send it now.
    if (document.visibilityState !== "visible") { if (timer) match(true).catch(() => {}); return; }
    if (!S.ready) return;
    if (S.icuKey) match().catch(() => {});
    const typing = sheet.open || tab === "settings";
    if (shown !== today() && !typing) { shown = today(); calWeek = null; draw(); }
    if (S.icuKey && !busy && (!S.lastSync || Date.now() - S.lastSync > 6e5)) { busy = true; try { await pull(); if (!sheet.open && tab !== "settings") draw(); } catch { /* the button reports errors */ } busy = false; }
  }
  document.addEventListener("visibilitychange", wake);

  rebuild(); draw(); if (S.ready) enter(); wake();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
