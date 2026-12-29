/* The training plan. Pure functions only: no page, no storage, no network.
   Everything the app shows about a workout is worked out here. */
(function (root) {
  "use strict";

  const RACE = "2027-11-07";
  const BLOCK_WEEKS = 18;
  const HALF_MI = 13.1094, FULL_MI = 26.2188;
  const DIST = { "5k": 3.10686, "10k": 6.21371, half: HALF_MI, full: FULL_MI };

  // ---- dates: always local calendar days, never UTC ----
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return ymd(d); };
  const monday = (s) => add(s, -((day(s).getDay() + 6) % 7));
  const between = (a, b) => Math.round((day(b) - day(a)) / 864e5);

  const BLOCK_START = add(monday(RACE), -7 * (BLOCK_WEEKS - 1));

  // ---- paces, in seconds per mile ----
  // Riegel's formula turns one race result into the pace for another distance.
  const raceTime = (sec, from, to) => sec * Math.pow(to / from, 1.06);

  function paces(profile) {
    const half = raceTime(profile.raceSec, DIST[profile.raceDist], HALF_MI);
    const hp = half / HALF_MI;
    const at = (mi) => raceTime(half, HALF_MI, mi) / mi;
    const adj = profile.repAdj || 0;
    const range = (mid, w) => [Math.round(mid - w), Math.round(mid + w)]; // [faster, slower]
    const marathon = half * Math.pow(2, 1.06), careful = half * Math.pow(2, 1.11);
    return {
      halfSec: Math.round(half),
      easy: [Math.round(hp * 1.15), Math.round(hp * 1.27)],
      short: range(at(9.3206) + adj, 6),    // about 15K race pace
      medium: range(hp + adj, 6),           // about half marathon pace
      long: range(at(18.6411) + adj, 6),    // about 30K race pace
      race: [Math.round(marathon / FULL_MI), Math.round(careful / FULL_MI)],
      finish: [marathon, careful],
      // The pace she could race for one hour: what intervals.icu calls threshold.
      threshold: Math.round(hp * Math.pow(3600 / half, 0.06 / 1.06)),
    };
  }

  const mmss = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
  const hmm = (s) => { const m = Math.round(s / 60); return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
  const paceText = (r) => `${mmss(r[0])}–${mmss(r[1])}`;

  // ---- the block, week by week ----
  // t, h: the two rep days as [reps, minutes]. long: minutes. rp: race-pace
  // part of the long run as [reps, minutes]. e: the two easy runs. down: an
  // easier week.
  const BLOCK = [
    { t: [8, 3],  h: [4, 6],  long: 90,  e: [40, 30] },
    { t: [9, 3],  h: [3, 8],  long: 100, e: [40, 30] },
    { t: [10, 3], h: [3, 10], long: 110, e: [40, 35] },
    { t: [6, 3],  h: [3, 6],  long: 80,  e: [35, 30], down: true },
    { t: [10, 3], h: [5, 6],  long: 110, e: [45, 35] },
    { t: [8, 4],  h: [4, 8],  long: 120, e: [45, 35], rp: [1, 20] },
    { t: [11, 3], h: [3, 10], long: 130, e: [45, 40] },
    { t: [7, 3],  h: [3, 6],  long: 90,  e: [40, 30], down: true },
    { t: [9, 4],  h: [6, 6],  long: 140, e: [50, 40], rp: [1, 30] },
    { t: [12, 3], h: [4, 8],  long: 150, e: [50, 40] },
    { t: [9, 4],  h: [4, 10], long: 160, e: [50, 40], rp: [2, 20] },
    { t: [7, 3],  h: [3, 6],  long: 110, e: [40, 30], down: true },
    { t: [12, 3], h: [5, 8],  long: 165, e: [50, 40], rp: [2, 25] },
    { t: [10, 3], h: [3, 10], long: 130, e: [50, 35] },
    { t: [9, 4],  h: [4, 8],  long: 180, e: [50, 35] },
    { t: [8, 3],  h: [3, 10], long: 120, e: [45, 30], rp: [1, 30] },
    { t: [6, 3],  h: [3, 6],  long: 75,  e: [35, 30] },
    { race: true },
  ];
  const PHASES = [
    { to: 4, name: "Settle in", say: "Learn how controlled the reps should feel." },
    { to: 8, name: "Build", say: "Long runs pass two hours. Easy days stay easy." },
    { to: 12, name: "Strongest weeks", say: "The most training you will do. Sleep and eat to match." },
    { to: 15, name: "Peak", say: "Your longest runs. Practise breakfast, gels and shoes." },
    { to: 18, name: "Taper", say: "Less running so you arrive fresh. Feeling restless is normal." },
  ];
  // Between now and July: the same week, kept gentle, repeating every four.
  const BASE = [
    [{ t: [6, 3], h: [3, 6] }, { t: [7, 3], h: [3, 6] }, { t: [8, 3], h: [4, 6] }, { t: [5, 3], h: [2, 6], down: true }],
    [{ t: [8, 3], h: [3, 8] }, { t: [9, 3], h: [4, 6] }, { t: [10, 3], h: [3, 8] }, { t: [6, 3], h: [3, 6], down: true }],
  ];
  const LEVEL = {
    low:  { easy: [30, 25], long: 50, scale: 0.85, cap: 90 },
    mid:  { easy: [35, 30], long: 65, scale: 1,    cap: 95 },
    high: { easy: [45, 35], long: 80, scale: 1.1,  cap: 105 },
  };
  const five = (n) => Math.round(n / 5) * 5;

  function weekSpec(mon, profile, start) {
    const n = Math.round(between(BLOCK_START, mon) / 7) + 1;
    const lvl = LEVEL[profile.level];
    if (n > BLOCK_WEEKS) return null;
    if (n >= 1) {
      const w = BLOCK[n - 1];
      const p = PHASES.find((x) => n <= x.to);
      return { ...w, kind: "block", n, phase: p.name, say: w.down ? "An easier week, on purpose. This is when the training sinks in." : p.say,
        e: w.e && w.e.map((m) => five(m * lvl.scale)) };
    }
    const k = Math.round(between(monday(start), mon) / 7);
    if (k < 0) return null;
    const cyc = Math.floor(k / 4);
    const b = BASE[Math.min(cyc, 1)][k % 4];
    const long = Math.min(lvl.cap, lvl.long + 5 * (k % 4 === 3 ? k - 1 : k));
    return { ...b, kind: "base", n: k + 1, phase: "Base", e: lvl.easy, oneRepDay: k < 2,
      long: b.down ? five(long * 0.75) : long,
      say: k < 2 ? "One rep day to start. Get used to the feel." : b.down ? "An easier week, on purpose. This is when the training sinks in."
        : "Steady weeks that get you ready for the block in July." };
  }

  // ---- sessions ----
  const TYPES = {
    easy:   { label: "Easy run",    feel: "You can talk in full sentences the whole way." },
    short:  { label: "Short reps",  feel: "Quick but smooth. You could say a short sentence." },
    medium: { label: "Medium reps", feel: "Steady and strong. You are never fighting to hold on." },
    long:   { label: "Long reps",   feel: "Comfortably hard. Almost relaxed for the first half." },
    longrun:{ label: "Long run",    feel: "Slow enough to chat. Finish tired, not wrecked." },
    lift:   { label: "Lifting",     feel: "Stop every set with two or three good reps left." },
    race:   { label: "Race day",    feel: "Hold back until mile 20, then use what is left." },
    rest:   { label: "Rest",        feel: "" },
  };
  const isReps = (t) => t === "short" || t === "medium" || t === "long";
  const repType = (min) => (min <= 4 ? "short" : min <= 8 ? "medium" : "long");

  function reps([n, min]) {
    const type = repType(min), rest = 1;
    const steps = [{ k: "warm", min: 12, pace: "easy" }, { k: "set", n, min, rest, pace: type }, { k: "cool", min: 10, pace: "easy" }];
    // The last rest runs straight into the cool-down, so it is not counted.
    return { type, title: `${n} × ${min} min reps`, steps, min: 22 + n * min + (n - 1) * rest, work: n * min };
  }
  const easy = (min, title) => ({ type: "easy", title: title || `${min} min easy run`, steps: [{ k: "easy", min, pace: "easy" }], min, work: 0 });
  function longRun(min, rp) {
    if (!rp) return { type: "longrun", title: `${durText(min)} long run`, steps: [{ k: "easy", min, pace: "easy" }], min, work: 0 };
    const [n, m] = rp, rest = 5, cool = 5;
    const inner = n * m + (n - 1) * rest;
    const steps = [{ k: "easy", min: min - inner - cool, pace: "easy" },
      n > 1 ? { k: "set", n, min: m, rest, pace: "race" } : { k: "race", min: m, pace: "race" },
      { k: "cool", min: cool, pace: "easy" }];
    return { type: "longrun", title: `${durText(min)} long run, part at race pace`, steps, min, work: 0, racePart: n * m };
  }
  function durText(min) {
    const h = Math.floor(min / 60), m = Math.round(min % 60);
    return !h ? `${m} min` : m ? `${h} h ${m} min` : `${h} h`;
  }

  // ---- lifting: twice a week, after the rep runs, so easy days stay easy ----
  const LIFTS = [
    { name: "Legs and core", moves: [["Squat or leg press", 6], ["Romanian deadlift", 8], ["Calf raise", 12], ["Side plank, each side", "30 sec"]] },
    { name: "Single leg and upper body", moves: [["Split squat, each leg", 8], ["Hip thrust", 8], ["Row", 8], ["Push-up or press", 8]] },
  ];
  function lift(i, date, light) {
    const sets = light ? 2 : 3;
    return { type: "lift", id: "lift-" + date, date, n: i, light, title: LIFTS[i].name, min: light ? 25 : 40,
      moves: LIFTS[i].moves.map(([a, b]) => [a, `${sets} × ${b}`]) };
  }
  function lifts(w, mon, profile, start) {
    const want = profile.lifts ?? 2;
    if (!want || w.race) return [];
    const shift = profile.longDay === "sat" ? -1 : 0;
    // Less lifting as the race gets close: lighter from week 16, once in week 17.
    const many = w.kind === "block" && w.n === 17 ? 1 : want, light = !!w.down || (w.kind === "block" && w.n >= 16);
    return [1, 3].slice(0, many).map((d, i) => lift(i, add(mon, d + shift), light)).filter((x) => x.date >= start);
  }

  // ---- a day toned down because she does not feel well ----
  function ease(s) {
    const keep = { id: s.id, date: s.date, eased: true, was: s.title };
    if (s.type === "longrun") return { ...longRun(Math.max(30, five(s.min * 0.6))), ...keep };
    return { ...easy(Math.min(30, Math.max(20, five(s.min * 0.7)))), ...keep };
  }

  // ---- why this one, on this day ----
  function why(s, w, before, after) {
    if (s.type === "race") return "Everything before this was practice for today.";
    if (s.eased) return `In place of ${s.was}, because you are not feeling your best. You will not lose fitness.`;
    const taper = w.kind === "block" && w.n >= 16;
    if (s.type === "easy") {
      if (after && after.type === "race") return "Just enough to loosen your legs for tomorrow.";
      if (after && after.type === "longrun") return "Short, so your legs are fresh for the long run tomorrow.";
      if (before && isReps(before.type)) return "Your legs recover from yesterday's reps while you still build endurance.";
      return "Easy miles build the endurance a marathon needs.";
    }
    if (s.type === "longrun") {
      if (s.racePart) return "Race pace on tired legs, which is what the last miles in New York feel like.";
      if (taper) return "Shorter now, so you reach the start line fresh.";
      if (w.down) return "Shorter this week so your body can catch up.";
      if (s.min >= 150) return "Gets your legs, stomach and head used to hours on your feet.";
      return "Builds your endurance, a little longer most weeks.";
    }
    if (taper) return "Keeps your legs sharp while you run less.";
    if (s.type === "short") return w.kind === "block" ? "Faster than race pace, in short pieces, so race pace feels calmer." : "Faster running in small pieces, so you get fitter without wearing out.";
    if (s.type === "medium") return "Teaches you to hold a strong pace for longer.";
    return "The closest reps to marathon effort. They teach you to stay steady.";
  }
  const liftWhy = (x) => (x.eased ? "Lighter, because you are not feeling your best." : x.light ? "Lighter this week, to keep your strength without tired legs."
    : x.n ? "Running is one leg at a time, so this trains one leg at a time." : "Strong legs hold their form when you get tired.");

  /** The seven days of a week, before she moves anything. */
  function week(mon, profile, start) {
    const w = weekSpec(mon, profile, start);
    if (!w) return null;
    let d;
    if (w.race) {
      d = [null, reps([5, 3]), easy(30), null, profile.days > 4 ? easy(25) : null, easy(15, "15 min shake-out"),
        { type: "race", title: "New York City Marathon", steps: [{ k: "race", min: 0, pace: "race" }], min: 0, work: 0 }];
    } else {
      const extra = profile.days >= 6 ? easy(30) : null;
      const second = profile.days >= 5 ? easy(w.e[1]) : null;
      const thu = w.oneRepDay ? easy(w.e[1]) : reps(w.h);
      d = [null, reps(w.t), easy(w.e[0]), thu, extra, second, longRun(w.long, w.rp)];
      if (profile.longDay === "sat") d.push(d.shift()); // whole week one day earlier
    }
    const sessions = [];
    d.forEach((s, i) => { if (s && add(mon, i) >= start) sessions.push({ ...s, id: add(mon, i), date: add(mon, i) }); });
    return { ...w, monday: mon, sessions, lifts: lifts(w, mon, profile, start), off: [] };
  }

  /** Every week from her start to race day, with her moves applied, then any
      days she asked to tone down: care is { date: "ease" | "rest" }. */
  function build(profile, start, moves, care) {
    care = care || {};
    const out = [];
    for (let m = monday(start); m <= RACE; m = add(m, 7)) {
      const w = week(m, profile, start);
      if (!w) continue;
      for (const s of [...w.sessions, ...w.lifts]) {
        const to = (moves || {})[s.id];
        if (to && monday(to) === m) s.date = to;
      }
      const mild = (s) => s.type === "race" || !care[s.date];
      w.off = w.sessions.filter((s) => !mild(s) && care[s.date] === "rest");
      w.sessions = w.sessions.filter((s) => !w.off.includes(s)).map((s) => (mild(s) ? s : ease(s)));
      w.lifts = w.lifts.filter((x) => care[x.date] !== "rest").map((x) => (care[x.date] ? { ...lift(x.n, x.date, true), id: x.id, eased: true } : x));
      for (const list of [w.sessions, w.lifts]) list.sort((a, b) => (a.date < b.date ? -1 : 1));
      w.minutes = w.sessions.reduce((t, s) => t + s.min, 0);
      w.work = w.sessions.reduce((t, s) => t + s.work, 0);
      out.push(w);
    }
    const on = new Map(out.flatMap((w) => w.sessions).map((s) => [s.date, s]));
    for (const w of out) {
      for (const s of w.sessions) s.why = why(s, w, on.get(add(s.date, -1)), on.get(add(s.date, 1)));
      for (const x of w.lifts) x.why = liftWhy(x);
    }
    return out;
  }

  /** Rough miles, for "about 5 mi". */
  function miles(s, P) {
    if (s.type === "race") return FULL_MI;
    const mid = (k) => (P[k][0] + P[k][1]) / 2 / 60;
    return s.steps.reduce((t, x) => t + (x.k === "set"
      ? x.n * x.min / mid(x.pace) + (x.n - 1) * x.rest / mid("easy") : x.min / mid(x.pace)), 0);
  }

  /** Bars for the picture of a workout: each has minutes and an effort name. */
  function bars(s) {
    const out = [];
    for (const x of s.steps) {
      if (x.k !== "set") { out.push({ min: x.min, pace: x.pace }); continue; }
      for (let i = 0; i < x.n; i++) {
        out.push({ min: x.min, pace: x.pace });
        if (i < x.n - 1) out.push({ min: x.rest, pace: "easy" });
      }
    }
    return out;
  }

  /** The instructions, one short line per step. */
  function lines(s, P) {
    const p = (k) => `${paceText(P[k])} per mile`;
    if (s.type === "race") return [["Miles 1–2", "It starts uphill. Go slower than you want to."],
      ["Miles 3–20", p("race")], ["Last 10K", "The hard part. Use what you saved."]];
    return s.steps.map((x) => {
      if (x.k === "warm") return [`${x.min} min`, "Easy jog to warm up"];
      if (x.k === "cool") return [`${x.min} min`, "Easy jog to finish"];
      if (x.k === "race") return [`${x.min} min`, `Race pace, ${p("race")}`];
      if (x.k === "set") return [`${x.n} × ${x.min} min`, `${x.pace === "race" ? "Race pace, " : ""}${p(x.pace)}. Jog or walk ${x.rest} min between each.`];
      return [durText(x.min), `Easy, ${p("easy")} or slower`];
    });
  }

  /** The same workout in intervals.icu's own text, slower pace first. */
  function icuText(s, P) {
    const p = (k) => `${mmss(P[k][1])}-${mmss(P[k][0])}/mi Pace`;
    const out = [];
    for (const x of s.steps) {
      if (x.k === "warm") out.push("Warmup", `- ${x.min}m ${p("easy")}`, "");
      else if (x.k === "cool") out.push("Cooldown", `- ${x.min}m ${p("easy")}`, "");
      else if (x.k === "set") out.push(`Main set ${x.n}x`, `- ${x.min}m ${p(x.pace)}`, `- ${x.rest}m ${p("easy")}`, "");
      else out.push(`- ${x.min}m ${p(x.pace)}`, "");
    }
    return out.join("\n").trim();
  }

  const TAG = "five-bridges-";
  function icuEvents(weeks, P, from, to) {
    return weeks.flatMap((w) => w.sessions).filter((s) => s.date >= from && s.date <= to && s.type !== "race").map((s) => ({
      category: "WORKOUT", type: "Run", start_date_local: `${s.date}T00:00:00`, external_id: TAG + s.id,
      name: s.title[0].toUpperCase() + s.title.slice(1), description: icuText(s, P), moving_time: s.min * 60, target: "PACE",
    }));
  }

  root.Plan = { RACE, BLOCK_WEEKS, BLOCK_START, DIST, FULL_MI, TYPES, PHASES, TAG, ymd, day, add, monday, between, paces, mmss, hmm,
    paceText, durText, build, miles, bars, lines, icuText, icuEvents, isReps };
  if (typeof module !== "undefined") module.exports = root.Plan;
})(typeof window !== "undefined" ? window : globalThis);
