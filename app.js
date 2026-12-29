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
  const blank = () => ({ v: 1, profile: { raceDist: "half", raceSec: 7500, level: "mid", days: 5, longDay: "sun", repAdj: 0 },
    start: null, ready: false, log: {}, moves: {}, acts: [], hidden: 0, icuKey: "", lastSync: null });
  let S = blank(), canSave = true;
  try { const raw = localStorage.getItem(KEY); if (raw) S = { ...blank(), ...JSON.parse(raw) }; } catch { canSave = false; }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch { canSave = false; toast("This browser will not save your data. Turn off private browsing."); }
  }

  let tab = "overview", calWeek = null, step = 0, weeks = [], pace = null;
  function rebuild() {
    pace = P.paces(S.profile);
    weeks = S.start ? P.build(S.profile, S.start, S.moves) : [];
  }
  const allSessions = () => weeks.flatMap((w) => w.sessions);
  const find = (id) => allSessions().find((s) => s.id === id);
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
    return `<div class="dial"><svg viewBox="0 0 200 200" role="img" aria-label="${n > 0 ? `Week ${n} of the 18-week block` : "The 18-week block has not started"}"><circle cx="100" cy="100" r="86" fill="none" stroke="var(--rest)" stroke-width="14" opacity=".45"/>${ticks}<circle cx="100" cy="100" r="86" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(at * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 100 100)"${n > 0 ? "" : " opacity=\"0\""}/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="#1b1b1c" stroke="#fff" stroke-width="5"/></svg><div><b class="num">${big}</b><span class="dim">${small}</span></div></div>`;
  }
  /** A session's own colour: one neon for each kind of run. */
  const own = (s) => (s.type === "race" ? "var(--race)" : `var(--${P.isReps(s.type) ? "reps" : s.type === "longrun" ? "run" : "easy"})`);
  const CALL = { easy: "EASY", short: "REPS", medium: "REPS", long: "REPS", longrun: "LONG RUN", race: "RACE DAY" };
  const head = (over, title, chip) => `<header class="ph"><div><p class="dim">${over}</p><h1>${title}</h1></div>${chip ? `<span class="chip">${chip}</span>` : ""}</header>`;
  const chipFor = (w) => (!w ? "" : w.kind === "base" ? "Base week" : w.race ? "Race week" : `Week ${w.n} of 18: ${w.phase}`);

  // ---------- overview ----------
  function overview() {
    const t = today(), left = P.between(t, P.RACE), w = weekOf(t);
    if (left < 0) return `<div class="wrap">${head("New York City Marathon", "Overview")}<section class="card call"><p class="dim">The call</p><strong class="word">REST</strong><p>You did it. Take two weeks before you run hard again. Every run is saved in your log.</p></section></div>`;
    const n = w && w.kind === "block" ? w.n : 0;
    const s = w && w.sessions.find((x) => x.date === t), st = s && status(s);
    const next = allSessions().find((x) => x.date > t);
    const call = s ? `<strong class="word">${st.done ? "DONE" : CALL[s.type]}</strong>
        <p class="what">${esc(s.title)}</p>
        <p class="dim">${s.type === "race" ? "26.2 miles" : `${P.durText(s.min)}, about ${about(s)} miles`}. ${esc(P.TYPES[s.type].feel)}</p>${bars(s)}${steps(s)}
        <div class="row"><button class="go" type="button" data-open="${s.id}">${st.done ? "See your run" : "Open workout"}</button></div>`
      : `<strong class="word">REST</strong><p>No running today. This is when your legs get stronger.</p>
        ${next ? `<p class="dim">Next, ${fmt(next.date, { weekday: "long" })}</p><p class="what"><i style="background:${own(next)}"></i>${esc(next.title)}</p>${bars(next)}<div class="row"><button type="button" data-open="${next.id}">Open workout</button></div>` : ""}`;
    const mine = inWeek(runs(), P.monday(t));
    const planned = w ? w.sessions : [];
    const doneN = planned.filter((x) => status(x).done).length;
    const plannedMi = Math.round(planned.reduce((a, x) => a + P.miles(x, pace), 0));
    const longest = runs().reduce((m, r) => Math.max(m, r.mi || 0), 0);
    // Two of the last two rep days felt too hard: offer slower reps, never apply it alone.
    const lastReps = allSessions().filter((x) => P.isReps(x.type) && x.date <= t && status(x).done && status(x).feel).slice(-2);
    const tooHard = lastReps.length === 2 && lastReps.every((x) => status(x).feel === "hard") && S.profile.adjAt !== lastReps[1].id;
    const toGo = left === 0 ? dial(n, "Today", "race day") : left < 15 ? dial(n, left, left === 1 ? "day to go" : "days to go") : dial(n, Math.ceil(left / 7), "weeks to go");
    const top = Math.max(60, ...planned.map((x) => x.min));
    const strip = [...Array(7)].map((_, i) => {
      const d = P.add(P.monday(t), i), x = planned.find((q) => q.date === d), nm = `<span>${wd(d)[0]}</span>`, now = d === t ? " now" : "";
      if (!x) return `<div class="${now}"><i class="none"></i>${nm}</div>`;
      const ok = status(x).done, race = x.type === "race";
      return `<button type="button" class="${now}${ok ? " ok" : ""}" data-open="${x.id}" aria-label="${fmt(d, { weekday: "long" })}: ${esc(x.title)}${ok ? ", done" : ""}"><i style="height:${race ? 100 : Math.max(12, Math.round(x.min / top * 100))}%;background:${own(x)}"></i>${nm}</button>`;
    }).join("");
    return `<div class="wrap">${head(fmt(t, { weekday: "long", month: "long", day: "numeric" }), "Overview", chipFor(w))}
        ${tooHard ? `<div class="msg stack"><p><b>Your last two rep days felt too hard.</b> Reps should feel controlled, so let's slow them by 10 seconds a mile.</p><div class="row"><button class="go" type="button" data-act="slow" data-id="${lastReps[1].id}">Slow my reps</button><button type="button" data-act="noslow" data-id="${lastReps[1].id}">Keep them</button></div></div>` : ""}
        <div class="ov"><section class="card call${s ? " neon" : ""}"${s ? ` style="--c:${own(s)}"` : ""}><p class="dim">Today's call</p>${call}</section>
          <div class="sidecol"><section class="card count">${toGo}<div class="stack"><h2>New York City Marathon</h2><p class="dim">Sunday, November 7, 2027</p><p>${n ? esc(w.say) : `Your 18-week block starts ${fmt(P.BLOCK_START, { month: "long", day: "numeric" })}. Base weeks until then.`}</p></div></section>
          <section class="card"><div class="row apart"><h2>This week</h2><button class="quiet" type="button" data-tab="calendar">Calendar</button></div><div class="strip">${strip}</div><p class="small dim">${doneN} of ${planned.length} done</p></section></div></div>
        <section class="stats" aria-label="Your numbers">
          <div><span class="dim">This week</span><span class="num">${mi1(sum(mine, "mi"))} <small>of ${plannedMi} mi</small></span></div>
          <div><span class="dim">Longest run</span><span class="num">${longest ? mi1(longest) : "0"} <small>mi</small></span></div>
          <div><span class="dim">Easy pace</span><span class="num">${P.paceText(pace.easy)}</span></div>
          <div><span class="dim">Marathon estimate</span><span class="num">${P.hmm(pace.finish[0])}–${P.hmm(pace.finish[1])}</span></div>
        </section>
        ${S.icuKey ? `<section class="card">${syncRow()}</section>` : `<div class="msg row apart"><p>Connect intervals.icu and your runs log themselves.</p><button type="button" data-act="connect">Connect</button></div>`}
      </div>`;
  }
  const syncRow = () => `<div class="stack"><div class="row"><button type="button" data-act="sync">Get my latest runs</button><button type="button" data-act="push">Send next 7 days to my watch</button></div>
    <p class="small dim">${S.lastSync ? `Last updated ${new Date(S.lastSync).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.` : "Not updated yet."} Workouts go to your watch through intervals.icu.</p>${blocked()}</div>`;
  const blocked = () => S.hidden ? `<p class="msg small">${plural(S.hidden, "run")} came from Strava, and Strava does not let intervals.icu share the details. Connect your watch straight to intervals.icu to fix this.</p>` : "";

  /** The week as seven columns; on a phone the same seven days stack. */
  function weekGrid(w) {
    let out = "";
    for (let i = 0; i < 7; i++) {
      const d = P.add(w.monday, i), list = w.sessions.filter((s) => s.date === d);
      const cards = d < S.start ? "" : list.map((s) => {
        const st = status(s);
        const word = st.done ? (st.mi ? `Done, ${mi1(st.mi)} mi` : "Done") : st.skipped ? "Skipped" : st.missed ? "Missed" : s.type === "race" ? "26.2 mi" : P.durText(s.min);
        return `<button type="button" class="ses${st.done ? " ok" : ""}${st.skipped || st.missed ? " off" : ""}" style="--c:${own(s)}" data-open="${s.id}"><span class="dim small">${esc(P.TYPES[s.type].label)}</span><b>${esc(P.isReps(s.type) ? s.title.replace(" reps", "") : s.type === "race" ? "NYC Marathon" : P.durText(s.min))}</b>${bars(s, true)}<span class="small">${s.type === "easy" || s.type === "longrun" ? (st.done || st.skipped || st.missed ? word : s.racePart ? `${s.racePart} min at race pace` : `about ${about(s)} mi`) : word}</span></button>`;
      }).join("") || `<p class="dim restday">Rest</p>`;
      out += `<div class="col${d === today() ? " now" : ""}"><p class="dn"><b>${wd(d)}</b> <span class="dim">${P.day(d).getDate()}</span></p>${cards}</div>`;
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
    return `<div class="wrap">${head("Calendar", `${md(w.monday)} – ${md(P.add(w.monday, 6))}`, chipFor(w))}
      <div class="row apart"><p>${esc(w.race ? "Everything short. Sleep, eat and stay off your feet." : w.say)} <span class="dim">${w.race ? "Race on Sunday." : `${P.durText(w.minutes)}, about ${Math.round(w.sessions.reduce((q, s) => q + P.miles(s, pace), 0))} miles.`}</span></p>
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
        <p>${esc(why)}</p><p class="feel"><b>How it should feel:</b> ${esc(k === "race" ? "Easy at first, honest work by the end." : P.TYPES[k].feel)}</p>
        ${s ? `<div><button type="button" data-open="${s.id}">${s.date >= t ? "Next" : "Example"}: ${md(s.date)}, ${esc(s.title)}</button></div>` : ""}</section>`;
    };
    return `<div class="wrap">${head("Sessions", "Six kinds of run", "Norwegian singles")}
      <section class="card tint"><h2>Finish every rep day able to do two more</h2><p>That is the whole idea: one run a day, up to two days a week of reps at a pace you control, and everything else easy. If you are racing the reps, slow down.</p></section>
      <div class="kinds">${["easy", "longrun", "short", "medium", "long", "race"].map(kind).join("")}</div>
      <section class="card"><h2>When life gets in the way</h2><ul class="steps">
        <li><b>Missed one</b><span>Skip it and carry on. Never squeeze two workouts into one day to catch up.</span></li>
        <li><b>Bad day</b><span>Open the workout and move it, or do the time as an easy run.</span></li>
        <li><b>Hot or hilly</b><span>Ignore the pace. Go by how it should feel.</span></li>
        <li><b>Sick or sore</b><span>Rest. Pain that changes how you run needs a doctor or physio, not a workout.</span></li></ul></section></div>`;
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
    return `<div class="wrap">${head("What you ran", "Training log", `${last4.length} runs in 4 weeks`)}<section class="card">${S.icuKey ? syncRow() : `<p>Open any workout and mark it done, or connect intervals.icu and it fills in by itself.</p><div><button type="button" data-act="connect">Connect intervals.icu</button></div>`}</section>
      <section class="stats" aria-label="Last four weeks"><div><span class="dim">Runs, 4 weeks</span><span class="num">${last4.length}</span></div>
        <div><span class="dim">Miles, 4 weeks</span><span class="num">${mi1(sum(last4, "mi"))}</span></div>
        <div><span class="dim">Time, 4 weeks</span><span class="num">${P.durText(Math.round(sum(last4, "min")))}</span></div>
        <div><span class="dim">Longest run</span><span class="num">${mi1(list.reduce((m, r) => Math.max(m, r.mi || 0), 0))} <small>mi</small></span></div></section>
      <section class="card"><h2>Weeks against the plan</h2><div class="hist">${rows.map(({ w, mi, plan }) => {
        const by = [...Array(7)].map((_, k) => sum(list.filter((r) => r.date === P.add(w.monday, k)), "min")), hi = Math.max(1, ...by);
        return `<div><span>${md(w.monday)}</span><span class="bar"><i style="width:${Math.min(100, plan ? mi / plan * 100 : 0)}%"></i></span><span>${mi1(mi)} of ${Math.round(plan)} mi</span><span class="days" aria-hidden="true">${by.map((m, k) => { const x = w.sessions.find((q) => q.date === P.add(w.monday, k)); return `<i style="height:${m ? Math.max(14, m / hi * 100) : 6}%${m && x ? `;background:${own(x)}` : ""}"></i>`; }).join("")}</span></div>`; }).join("")}</div></section>
      <section class="card"><h2>Every run</h2>${items ? `<div class="week">${items}</div>` : `<p class="dim">Your first run will show up here.</p>`}</section></div>`;
  }

  // ---------- one workout ----------
  const sheet = $("#sheet");
  function openSession(id) {
    const s = find(id); if (!s) return;
    const st = status(s), l = S.log[id] || {}, w = weekOf(s.date);
    const free = w ? [...Array(7)].map((_, i) => P.add(w.monday, i)).filter((d) => d >= S.start) : [];
    const canMove = s.type !== "race" && !st.done;
    const opt = (v, t) => `<label><input type="radio" name="feel" value="${v}" ${l.feel === v ? "checked" : ""}><span>${t}</span></label>`;
    sheet.innerHTML = `<div class="sheet"><div class="row apart"><p class="dim">${fmt(s.date, { weekday: "long", month: "long", day: "numeric" })}</p><button class="quiet" type="button" data-close>Close</button></div>
      <div class="stack"><h2 id="sheet-title" style="font-size:30px;font-weight:400">${esc(s.title)}</h2><p>${s.type === "race" ? "26.2 miles" : `${P.TYPES[s.type].label}. ${P.durText(s.min)}, about ${about(s)} miles.`}</p></div>
      ${bars(s)}${steps(s)}
      <p class="feel"><b>How it should feel:</b> ${esc(P.TYPES[s.type].feel)}${P.isReps(s.type) ? " Stop with two more reps in you." : ""}</p>
      ${s.min >= 90 ? `<p class="feel"><b>Bring food and water:</b> a gel or chews about every 30 to 40 minutes. Practise with what you will use on race day.</p>` : ""}
      ${st.synced ? `<p class="msg"><b>Done.</b> ${P.durText(Math.round(st.min))}${st.mi ? `, ${mi1(st.mi)} miles` : ""}${st.hr ? `, ${Math.round(st.hr)} bpm average` : ""}. From intervals.icu.</p>` : ""}
      ${s.date <= today() ? `<form class="form" id="logform" novalidate>
        <h3>${st.done ? "How did it go?" : "Mark it done"}</h3>
        ${st.synced ? "" : `<div class="half"><div><label for="lmin">Minutes</label><input id="lmin" inputmode="decimal" value="${esc(l.min || s.min || "")}"></div><div><label for="lmi">Miles</label><input id="lmi" inputmode="decimal" placeholder="Optional" value="${esc(l.mi || "")}"></div></div>`}
        <fieldset><legend>It felt</legend><div class="pick">${opt("easy", "Easy")}${opt("right", "Right")}${opt("hard", "Too hard")}</div></fieldset>
        <div><label for="lnote">Note</label><input id="lnote" maxlength="200" placeholder="Optional" value="${esc(l.note || "")}"></div>
        <p class="msg bad" id="lerr" hidden></p>
        <div class="row"><button class="go">Save</button>${st.done && !st.synced ? `<button type="button" data-act="undo" data-id="${id}">Not done after all</button>` : !st.done ? `<button type="button" data-act="${st.skipped ? "unskip" : "skip"}" data-id="${id}">${st.skipped ? "Undo skip" : "I skipped it"}</button>` : ""}</div></form>` : ""}
      ${canMove ? `<div><label for="move">Move to another day this week</label><select id="move" data-id="${id}">${free.map((d) => { const o = w.sessions.find((x) => x.date === d && x.id !== id); return `<option value="${d}" ${d === s.date ? "selected" : ""} ${o && (o.type === "race" || status(o).done) ? "disabled" : ""}>${fmt(d, { weekday: "long" })}${d === s.date ? "" : o ? ` (swap with ${esc(o.title)})` : " (rest day)"}</option>`; }).join("")}</select></div>` : ""}</div>`;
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
      S.log[id] = out; save(); sheet.close(); draw(); toast("Saved");
    };
    const m = $("#move", sheet);
    if (m) m.onchange = () => {
      const other = w.sessions.find((x) => x.date === m.value && x.id !== id), from = s.date, put = (sid, d) => { if (sid === d) delete S.moves[sid]; else S.moves[sid] = d; };
      put(id, m.value); if (other) put(other.id, from);
      save(); rebuild(); draw(); sheet.close();
      const hard = (x) => P.isReps(x.type) || x.type === "longrun", hs = weekOf(m.value).sessions.filter(hard).map((x) => x.date).sort();
      const close = hs.some((d, i) => i && P.between(hs[i - 1], d) < 2);
      toast(close ? "Moved. Two harder days are now back to back, so keep the first one gentle." : `Moved to ${fmt(m.value, { weekday: "long" })}${S.icuKey ? ". Send to your watch again to update it." : ""}`);
    };
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
  }
  sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest("[data-close]")) sheet.close(); });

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
    S.lastSync = Date.now(); save();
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
    return { ...S.profile, raceDist: dist, raceSec: sec, level: v("level"), days: +v("days"), longDay: v("longday"), repAdj: changed ? 0 : S.profile.repAdj };
  }
  const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`;
  const icuSteps = () => `<ol class="do">
      <li><div><b>Make a free account</b>Go to ${link("https://intervals.icu", "intervals.icu")} and sign up.</div></li>
      <li><div><b>Connect your watch, not Strava</b>In intervals.icu, open Settings and connect Garmin, Coros, Polar, Suunto or whatever you wear. Runs that arrive through Strava are locked and will not show up here.</div></li>
      <li><div><b>Turn on workouts for your watch</b>In the same place, tick "Upload planned workouts". This puts each day's run on your wrist. Not every brand has it.</div></li>
      <li><div><b>Set your threshold pace</b>In Settings, under Run, set threshold pace to <b style="display:inline">${P.mmss(pace.threshold)} per mile</b>.</div></li>
      <li><div><b>Copy your API key</b>It is at the bottom of the Settings page, under Developer Settings. Paste it here. It is like a password, so do not share it.</div></li></ol>
    <div><label for="ikey">API key</label><input id="ikey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.icuKey)}"><p class="small dim" style="margin-top:6px">Saved on this phone only, and sent only to intervals.icu.</p></div>
    <p class="msg bad" id="kerr" hidden></p>`;
  const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  function welcome() {
    const dots = `<p class="dim dots">Step ${step + 1} of 4</p>`;
    const bodies = [
      () => `<div class="form card"><h2>Welcome</h2><p>This is your plan for the New York City Marathon on November 7, 2027. Each day it tells you one thing to run and how it should feel.</p>
        ${installed() ? `<p class="msg">You opened this from your home screen, so you are ready to go.</p>` : `<ol class="do"><li><div><b>Put it on your home screen first</b>On iPhone: open this page in Safari, tap Share, then Add to Home Screen. On Android: open the menu in Chrome, then Add to Home screen.</div></li><li><div><b>Open it from there</b>On iPhone, the home screen app keeps its own data. Setting up in the browser means doing it twice.</div></li></ol>`}
        <div class="row"><button class="go" type="button" data-act="next">${installed() ? "Start" : "Continue"}</button><button type="button" data-act="restore">I have a backup</button></div></div>`,
      () => `<form class="form card" id="runner" novalidate><h2>About your running</h2>${runnerForm(S.profile)}<div class="row"><button class="go">Continue</button><button type="button" data-act="back">Back</button></div></form>`,
      () => `<form class="form card" id="keyform" novalidate><h2>Connect intervals.icu</h2><p>It passes your runs from your watch to this app, and your workouts from this app to your watch.</p>${icuSteps()}<div class="row"><button class="go">Connect</button><button type="button" data-act="next">Do this later</button><button type="button" data-act="back">Back</button></div></form>`,
      () => { const w = weeks.find((x) => x.sessions.length >= 3) || weeks[0]; return `<div class="form card"><h2>You are set</h2><p>These paces come from your race time. They will feel slower than you expect, and that is on purpose.</p>
        <ul class="steps"><li><b>Easy</b><span>${P.paceText(pace.easy)} per mile, or slower</span></li><li><b>Reps</b><span>${P.mmss(pace.short[0])}–${P.mmss(pace.long[1])} per mile. Shorter reps are a little faster.</span></li><li><b>Race pace</b><span>${P.paceText(pace.race)} per mile</span></li></ul>
        <h3>Your week looks like this</h3><ul class="steps">${w.sessions.map((s) => `<li><b>${fmt(s.date, { weekday: "long" })}</b><span>${esc(s.title)}</span></li>`).join("")}</ul>
        <p class="feel">New to this much running, hurt, pregnant or managing a health condition? Check with your doctor before you start.</p>
        <div class="row"><button class="go" type="button" data-act="finish">Show me today</button><button type="button" data-act="back">Back</button></div></div>`; },
    ];
    return `<div class="welcome"><div class="wrap"><div class="hello"><img src="logo.png" alt="" width="76" height="68"><div><p class="mark">KONTRA</p><p class="dim">New York City Marathon 2027</p></div></div>${dots}${bodies[step]()}</div></div>`;
  }

  // ---------- settings ----------
  function settings() {
    return `<div class="wrap">${head("Your plan and connections", "Settings")}<div class="two">
      <form class="form card" id="runner" novalidate><h2>Your running</h2><p class="dim">Update your race time whenever you race. The paces change with it.</p>${runnerForm(S.profile)}
        ${S.profile.repAdj ? `<div class="msg row apart"><span>Reps are slowed by ${S.profile.repAdj} seconds a mile.</span><button type="button" data-act="resetadj">Undo</button></div>` : ""}
        <div><button class="go">Save</button></div></form>
      <div class="sidecol"><form class="form card" id="keyform" novalidate><h2>intervals.icu</h2>${S.icuKey ? `<p>Connected.</p>` : ""}${icuSteps()}<div class="row"><button class="go">${S.icuKey ? "Update key" : "Connect"}</button>${S.icuKey ? `<button type="button" data-act="disconnect">Disconnect</button>` : ""}</div></form>
      <section class="form card"><h2>Backup</h2><p>Everything lives on this phone. Save a copy now and then, and before you change phones. Your API key is left out.</p><div class="row"><button type="button" data-act="backup">Save a backup</button><button type="button" data-act="restore">Restore a backup</button></div></section></div></div></div>`;
  }

  // ---------- backup ----------
  async function backup() {
    const name = `kontra-${today()}.json`, file = new File([JSON.stringify({ ...S, icuKey: "" })], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function restore() {
    const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
    i.onchange = async () => {
      try {
        const d = JSON.parse(await i.files[0].text()), p = d.profile;
        if (d.v !== 1 || !/^\d{4}-\d\d-\d\d$/.test(d.start) || !P.DIST[p.raceDist] || !(p.raceSec > 0) || !["low", "mid", "high"].includes(p.level)) throw 0;
        if (S.ready && !confirm("Replace everything in the app with this backup?")) return;
        S = { ...blank(), ...d, icuKey: S.icuKey, ready: true }; save(); rebuild(); go("overview"); toast("Backup restored");
      } catch { toast("That file is not a Kontra backup."); }
    };
    i.click();
  }

  // ---------- drawing and clicks ----------
  const VIEWS = { overview, calendar, sessions, log, settings };
  const NAV = [["overview", "Overview", '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>'],
    ["calendar", "Calendar", '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'], ["sessions", "Sessions", '<path d="M2 12h4l2.5-6 4 13 3-9 2 2h4.5"/>'], ["log", "Log", '<path d="M4 6h16M4 12h16M4 18h10"/>']];
  function draw() {
    $("#top").hidden = !S.ready;
    $("#tabs").innerHTML = NAV.map(([k, t, ic]) => `<button type="button" data-tab="${k}" ${k === tab ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${t}</button>`).join("");
    $("#gear").toggleAttribute("aria-current", tab === "settings");
    document.body.classList.toggle("in", S.ready);
    $("#main").innerHTML = S.ready ? VIEWS[tab]() : welcome();
    const r = $("#runner"); if (r) r.onsubmit = (e) => { e.preventDefault(); const p = readRunner(r); if (!p) return;
      const shape = p.days !== S.profile.days || p.longDay !== S.profile.longDay;
      S.profile = p; if (!S.start) S.start = today(); if (shape) S.moves = {}; save(); rebuild();
      if (S.ready) { draw(); toast("Saved. Your plan is updated."); } else { step = 2; draw(); scrollTo(0, 0); } };
    const k = $("#keyform"); if (k) k.onsubmit = async (e) => {
      e.preventDefault(); const v = $("#ikey", k).value.trim(), er = $("#kerr", k), old = S.icuKey;
      if (!/^[\x21-\x7e]{8,}$/.test(v)) { er.textContent = "Paste the whole key from intervals.icu."; er.hidden = false; return; }
      S.icuKey = v; if (!S.start) S.start = today();
      const btn = $(".go", k); btn.disabled = true; btn.textContent = "Checking…";
      try { const n = await pull(); save(); if (!S.ready) step = 3; draw(); scrollTo(0, 0); toast(`Connected. Found ${plural(n, "run")}.`); }
      catch (x) { S.icuKey = old; save(); er.textContent = x.message; er.hidden = false; btn.disabled = false; btn.textContent = "Connect"; }
    };
  }
  function go(t) { tab = t; draw(); scrollTo(0, 0); }
  const ACT = {
    next() { step++; draw(); scrollTo(0, 0); }, back() { step--; draw(); scrollTo(0, 0); },
    finish() { S.ready = true; save(); go("overview"); },
    connect() { go("settings"); $("#keyform")?.scrollIntoView(); },
    sync(b) { run(pull, b, (n) => `Up to date. ${plural(n, "run")} found.`); },
    push(b) { run(push, b, (n) => (n ? `${plural(n, "workout")} sent to intervals.icu.` : "Nothing left to send in the next 7 days.")); },
    slow(b) { S.profile.repAdj = (S.profile.repAdj || 0) + 10; S.profile.adjAt = b.dataset.id; save(); rebuild(); draw(); toast("Your reps are now 10 seconds a mile slower."); },
    noslow(b) { S.profile.adjAt = b.dataset.id; save(); draw(); },
    resetadj() { S.profile.repAdj = 0; save(); rebuild(); draw(); },
    disconnect() { S.icuKey = ""; save(); draw(); toast("Disconnected. The runs you already have stay."); },
    skip(b) { S.log[b.dataset.id] = { ...S.log[b.dataset.id], skipped: true, done: false }; save(); sheet.close(); draw(); toast("Skipped. Carry on with the next one."); },
    unskip(b) { delete S.log[b.dataset.id].skipped; save(); openSession(b.dataset.id); draw(); },
    undo(b) { delete S.log[b.dataset.id]; save(); sheet.close(); draw(); },
    backup, restore,
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.tab) go(d.tab); else if (b.id === "gear") go("settings"); else if (d.open) openSession(d.open);
    else if (d.week) { calWeek = d.week === "now" ? null : weeks[+d.week].monday; draw(); if (b.closest(".block")) scrollTo(0, 0); }
    else if (d.act) ACT[d.act](b);
  });
  let tt; function toast(t) { const el = $("#toast"); el.textContent = t; clearTimeout(tt); tt = setTimeout(() => { el.textContent = ""; }, 5000); }

  // Opened again on a later day: show that day, and fetch new runs quietly.
  let shown = today();
  async function wake() {
    if (document.visibilityState !== "visible" || !S.ready) return;
    const typing = sheet.open || tab === "settings";
    if (shown !== today() && !typing) { shown = today(); calWeek = null; draw(); }
    if (S.icuKey && !busy && (!S.lastSync || Date.now() - S.lastSync > 36e5)) { busy = true; try { await pull(); if (!sheet.open && tab !== "settings") draw(); } catch { /* the button reports errors */ } busy = false; }
  }
  document.addEventListener("visibilitychange", wake);

  rebuild(); draw(); wake();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
