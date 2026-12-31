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
    // fit: how far today is from that race, in percent. Above zero after time off, below as she improves.
    const half = raceTime(profile.raceSec, DIST[profile.raceDist], HALF_MI) * (1 + (profile.fit || 0) / 100);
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
      test: range(at(DIST["5k"]), 8),       // what a 5K test should come out at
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
    { to: 15, name: "Peak", say: "Your longest runs. Practice breakfast, gels and shoes." },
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
    lift:   { label: "Lifting",     feel: "Always finish a set knowing you had a few good reps left." },
    test:   { label: "Test day",    feel: "Hard but even. The first mile feels almost too easy, the last one takes all you have." },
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
  /** A 5K test: warm up, five hard kilometers, jog home. The minutes are a guess, only for her calendar. */
  const test = () => ({ type: "test", title: "5K test", steps: [{ k: "warm", min: 15, pace: "easy" }, { k: "test", min: 28, pace: "test" }, { k: "cool", min: 10, pace: "easy" }], min: 53, work: 0 });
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
  // Each move: name, reps by stage [learn, build, keep] (or seconds), rest in seconds, form cue, what to do if it is taken.
  const LIFTS = [
    { name: "Legs and core", warm: ["5 minutes easy on the bike, or straight from your run", "10 bodyweight squats and 10 slow leg swings each side"], moves: [
      ["Squat or leg press", [10, 6, 5], 120, "Sit down between your hips, knees over your toes, whole foot on the floor.", "Goblet squat with a dumbbell"],
      ["Romanian deadlift", [10, 8, 6], 120, "Push your hips back with a flat back until your hamstrings stretch, then stand tall.", "Hamstring curl machine"],
      ["Standing calf raise", [12, 12, 10], 60, "Pause for a second at the top and lower slowly.", "One leg at a time on a step"],
      ["Side plank, each side", ["20 sec", "30 sec", "30 sec"], 45, "Straight line from head to feet, hips high.", "Knees down if your hips drop"]] },
    { name: "Single leg and upper body", warm: ["5 minutes easy on the bike, or straight from your run", "8 bodyweight lunges each side and 10 glute bridges"], moves: [
      ["Split squat, each leg", [8, 8, 6], 90, "Most of your weight on the front heel, body tall.", "Step-up onto a box"],
      ["Hip thrust", [10, 8, 6], 90, "Chin tucked, squeeze at the top, no arch in your lower back.", "Glute bridge with a dumbbell"],
      ["Row", [10, 8, 8], 75, "Pull your elbow to your hip, shoulders down.", "Seated cable row or lat pulldown"],
      ["Push-up or press", [8, 8, 8], 75, "Ribs down, move slowly on the way down.", "Hands on a bench, or the chest press machine"]] },
  ];
  // How the gym work changes: learn the moves, build strength while running is small, then only keep it.
  const STAGES = {
    learn: { k: 0, sets: 3, min: 40, name: "Learn the moves", load: "Light. You could do 4 more good reps when you stop." },
    build: { k: 1, sets: 3, min: 45, name: "Build strength", load: "Heavy enough that you could do 2 or 3 more good reps when you stop." },
    keep: { k: 2, sets: 3, min: 40, name: "Keep your strength", load: "Heavy but clean. Always stop with 3 good reps left, so your legs stay fresh to run." },
    light: { k: 0, sets: 2, min: 25, name: "Light day", load: "About half your usual weight. You should leave feeling better than you came." },
  };
  function lift(i, date, light, stage) {
    const L = LIFTS[i], at = STAGES[light ? "light" : stage] || STAGES.learn, reps = (m) => (light && typeof m[1][0] === "number" ? 8 : m[1][at.k]);
    return { type: "lift", id: "lift-" + date, date, n: i, light, stage, title: L.name, min: at.min, load: at.load, goal: at.name, warm: L.warm,
      moves: L.moves.map((m) => [m[0], `${at.sets} × ${reps(m)}`]), gym: L.moves.map((m) => ({ rest: m[2], cue: m[3], swap: m[4], timed: typeof m[1][0] !== "number" })) };
  }
  function lifts(w, mon, profile, start) {
    const want = profile.lifts ?? 2;
    if (!want || w.race) return [];
    const shift = profile.longDay === "sat" ? -1 : 0;
    // Less lifting as the race gets close: lighter from week 16, once in week 17.
    const weeksIn = Math.round(between(monday(start), mon) / 7), stage = weeksIn < 4 ? "learn" : w.kind === "base" ? "build" : "keep";
    const many = w.kind === "block" && w.n === 17 ? 1 : want, light = !!w.down || (w.kind === "block" && w.n >= 16);
    return [1, 3].slice(0, many).map((d, i) => lift(i, add(mon, d + shift), light, stage)).filter((x) => x.date >= start);
  }

  // ---- a day toned down because she does not feel well ----
  function ease(s) {
    const keep = { id: s.id, date: s.date, eased: true, was: s.title };
    if (s.type === "longrun") return { ...longRun(Math.max(30, five(s.min * 0.6))), ...keep };
    return { ...easy(Math.min(30, Math.max(20, five(s.min * 0.7)))), ...keep };
  }

  // ---- rep days that follow how the last ones felt ----
  // tune is { date: { n } }: from that date on, rep days get n more (or fewer) reps.
  const levelOn = (tune, date) => { const k = Object.keys(tune || {}).filter((d) => d <= date).sort().at(-1); return k ? Math.max(-2, Math.min(2, Math.round(tune[k].n) || 0)) : 0; };
  function tuned(s, w, k) {
    const set = s.steps.find((x) => x.k === "set");
    // Never more in an easier week, near the race, or when one more rep would be a long one.
    if (k > 0 && (w.down || (w.kind === "block" && w.n >= 16) || set.min > 6)) return s;
    // At most a quarter more than the plan, never fewer than two.
    const n = Math.max(Math.min(2, set.n), Math.min(set.n + k, Math.floor(set.n * 1.25)));
    return n === set.n ? s : { ...reps([n, set.min]), id: s.id, date: s.date, tuned: n - set.n };
  }

  // ---- is she fitter? ----
  const middle = (x) => { const s = [...x].sort((q, z) => q - z), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  /** Steady runs as [{ date, beats }], beats being heartbeats per mile, oldest first. Fewer beats
      for the same mile means fitter. Needs eight runs over three weeks before it says anything. */
  function progress(list) {
    if (list.length < 8 || between(list[0].date, list.at(-1).date) < 21) return null;
    const was = middle(list.slice(0, 4).map((x) => x.beats)), now = middle(list.slice(-4).map((x) => x.beats)), gain = (was - now) / was;
    // Only half of the gain goes into the paces, and never more than 2% at once.
    return { was: Math.round(was), now: Math.round(now), gain, step: gain >= 0.03 ? Math.min(2, Math.round(gain * 100) / 2) : 0 };
  }
  /** The check-in: how much slower than her race to train for now, in percent, and how much to run. */
  function checkin(q) {
    const off = { now: 0, month: 2, quarter: 5, long: 8 }[q.off] || 0, age = { new: 0, year: 1, old: 2 }[q.age] || 0, feel = { fast: -1, right: 0, slow: 2, unsure: 0 }[q.easy] || 0, hurt = q.pain === "some" ? 1 : 0;
    const fit = Math.max(0, Math.min(12, off + age + feel + hurt));
    return { fit, level: q.long === "20" || q.long === "40" || q.off === "long" ? "low" : q.long === "75" && q.off === "now" ? "high" : "mid" };
  }
  /** Heart rate guides from a threshold or a highest heart rate, or null when neither is known. */
  function heart(lthr, max) {
    if (lthr > 120 && lthr < 215) return { easy: Math.round(lthr * 0.87), reps: [Math.round(lthr * 0.93), Math.round(lthr * 0.99)] };
    if (max > 140 && max < 230) return { easy: Math.round(max * 0.77), reps: [Math.round(max * 0.84), Math.round(max * 0.9)] };
    return null;
  }

  // ---- why this one, on this day ----
  function why(s, w, before, after) {
    if (s.type === "race") return "Everything before this was practice for today.";
    if (s.tuned) return s.tuned > 0 ? "One step up, because your last rep days felt easy." : "A little less than planned, because your last rep day felt hard.";
    if (s.eased) return `In place of ${s.was}, because you are not feeling your best. You will not lose fitness.`;
    const taper = w.kind === "block" && w.n >= 16;
    if (s.type === "easy") {
      if (after && after.type === "race") return "Just enough to loosen your legs for tomorrow.";
      if (after && after.type === "longrun") return "Short, so your legs are fresh for the long run tomorrow.";
      if (before && before.type === "test") return "Your legs recover from yesterday's test while you still build endurance.";
      if (before && isReps(before.type)) return "Your legs recover from yesterday's reps while you still build endurance.";
      return "Easy miles build the endurance a marathon needs.";
    }
    if (s.type === "test") return "Shows how fit you are right now, so your paces fit you and not an old race.";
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
    : (x.n ? "Running is one leg at a time, so this trains one leg at a time." : "Strong legs hold their form when you get tired.")
      + ({ learn: " These first weeks are for learning the moves with light weight.", build: " We build strength now, while the running is still small.", keep: " The running is big now, so we only keep the strength you built." }[x.stage] || ""));

  /** The same workout in plain words: what it trains, why it sits on this day, and how to run it.
      c is { before, after, last }: the sessions either side, and the last finished-by-date one of its type. */
  function tell(s, w, c) {
    const { before, after, last } = c || {}, taper = w.kind === "block" && w.n >= 16, set = s.steps && s.steps.find((x) => x.k === "set"), hardNext = after && (after.type === "longrun" || isReps(after.type));
    if (s.type === "lift") return { work: s.n ? "One leg at a time, plus your upper body. Every running step is a one-leg hop, so this keeps your hips level and your stride even." : "Your squat, your hamstrings, your calves and your core. They hold you upright when a run gets long.",
      why: s.why + (c && c.reps ? " It shares the day with your reps, so your easy days stay easy." : ""), tip: "Run first if you can, then lift later the same day. Always finish a set knowing you had more in you." };
    if (s.type === "race") return { work: "Everything. Your long runs, your reps, your patience.", why: s.why, tip: "Start slower than feels right. The first bridge climbs for a mile, so let people pass you." };
    if (s.type === "test") return { work: "Nothing new today. We are measuring: 5 kilometers, or 3.1 miles, as fast as you can hold evenly. It tells us your real paces and your real heart rate limits.",
      why: `${s.why} This is an easier week, so your legs are fresh.`, tip: "Pick a flat route. Hold back in the first mile, then build. If you feel ill or something hurts, move it or do easy running instead. The test can wait." };
    if (s.type === "easy") return { work: `Your endurance. ${s.min} easy minutes help your heart move more blood with each beat and teach your legs to burn fuel slowly.`,
      why: s.why, tip: "If you can't tell me a whole story, slow down. Walking up a hill counts." };
    if (s.type === "longrun") return { work: s.racePart ? `Endurance first, then ${s.racePart} minutes at race pace, so your legs learn that speed when they are already tired.` : `Staying power. ${durText(s.min)} on your feet toughens your legs and teaches your body to make its fuel last.`,
      why: s.why + (last && !s.eased && s.min > last.min ? ` It is ${Math.round(s.min - last.min)} minutes longer than your last one.` : ""),
      tip: s.racePart ? "Keep the easy part truly easy. The race pace part should feel smooth, not brave." : "Start slower than you want to. The last mile should feel like the first." };
    const { n, min } = set, all = n * min;
    const work = s.type === "short" ? `Your cruising speed: running quickly while still in control. ${n} pieces of ${min} minutes give you ${all} minutes of it without one long, tiring effort.`
      : s.type === "medium" ? `Holding a strong pace. ${min} minutes is long enough that you have to settle in and breathe, and you do it ${n} times for ${all} minutes in all.`
      : `Staying steady when it is comfortably hard. ${n} pieces of ${min} minutes, ${all} in all, at the rep pace closest to your marathon.`;
    const was = last && last.steps.find((x) => x.k === "set"), more = was && !s.tuned ? all - was.n * was.min : 0;
    const because = s.tuned || taper ? s.why : w.down ? "This is an easier week, so it is shorter on purpose. This is when the training sinks in."
      : w.kind === "base" ? "These early weeks get your legs used to controlled running, so the big weeks from July feel familiar."
      : s.type === "short" ? "It is a little faster than race pace, so race pace feels calmer." : s.type === "medium" ? "A marathon is one long steady effort, and this is how you get used to holding on." : "It is as close as reps get to race day, with short breaks to keep it safe.";
    return { work, why: [because, more > 0 && more <= 6 ? `It is ${more} minutes more than your last ${TYPES[s.type].label.toLowerCase()}, so you build a little at a time.` : "",
      hardNext ? "" : !before || before.type === "easy" ? "The day before is gentle and so is the day after, so you can run it well and recover." : ""].filter(Boolean).join(" "),
      tip: `Jog or walk the ${set.rest === 1 ? "minute" : set.rest + " minutes"} between them. Your last one should be as fast as your first, so begin a touch slow.` };
  }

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
      // Tests fall in the easier weeks, when she is fresh, and stop well before the race.
      const thu = w.oneRepDay ? easy(w.e[1]) : w.down && profile.tests !== false ? test() : reps(w.h);
      d = [null, reps(w.t), easy(w.e[0]), thu, extra, second, longRun(w.long, w.rp)];
      if (profile.longDay === "sat") d.push(d.shift()); // whole week one day earlier
    }
    const sessions = [];
    d.forEach((s, i) => { if (s && add(mon, i) >= start) sessions.push({ ...s, id: add(mon, i), date: add(mon, i) }); });
    return { ...w, monday: mon, sessions, lifts: lifts(w, mon, profile, start), off: [] };
  }

  /** Every week from her start to race day, with her moves applied, then any
      days she asked to tone down: care is { date: "ease" | "rest" }. */
  function build(profile, start, moves, care, tune) {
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
      w.sessions = w.sessions.map((s) => { const k = isReps(s.type) && !w.race ? levelOn(tune, s.date) : 0; return k ? tuned(s, w, k) : s; });
      w.off = w.sessions.filter((s) => !mild(s) && care[s.date] === "rest");
      w.sessions = w.sessions.filter((s) => !w.off.includes(s)).map((s) => (mild(s) ? s : ease(s)));
      w.lifts = w.lifts.filter((x) => care[x.date] !== "rest").map((x) => (care[x.date] ? { ...lift(x.n, x.date, true, x.stage), id: x.id, eased: true } : x));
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
    return s.steps.reduce((t, x) => t + (x.k === "test" ? DIST["5k"] : x.k === "set"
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
      if (x.k === "test") return ["3.1 miles", `As fast as you can hold evenly. Around ${p("test")} is a good start.`];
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
      else if (x.k === "test") out.push("5K test", `- 5km ${p("test")}`, "");
      else if (x.k === "cool") out.push("Cooldown", `- ${x.min}m ${p("easy")}`, "");
      else if (x.k === "set") out.push(`Main set ${x.n}x`, `- ${x.min}m ${p(x.pace)}`, `- ${x.rest}m ${p("easy")}`, "");
      else out.push(`- ${x.min}m ${p(x.pace)}`, "");
    }
    return out.join("\n").trim();
  }

  // ---- planned against actual ----
  /** The pace range a workout asks for, [faster, slower]. Reps: the reps alone. Other runs: the whole run. */
  function target(s, P) {
    if (s.type === "race") return P.race;
    const set = s.steps.find((x) => x.k === "set");
    if (isReps(s.type)) return P[set.pace];
    if (s.type === "test") return P.test;
    return [0, 1].map((i) => {
      let min = 0, mi = 0; const put = (m, k) => { min += m; mi += m * 60 / P[k][i]; };
      for (const x of s.steps) if (x.k === "set") { put(x.n * x.min, x.pace); put((x.n - 1) * x.rest, "easy"); } else put(x.min, x.pace);
      return Math.round(min * 60 / mi);
    });
  }
  /** Picks the reps out of a run's laps: right length, clearly faster than easy, with a rest between.
      Returns [[seconds per mile, heart rate], ...], or [] when the laps do not show them. */
  function pickReps(laps, s, P) {
    const set = s.steps.find((x) => x.k === "set"), cut = (P[set.pace][1] + P.easy[0]) / 2;
    const all = (Array.isArray(laps) ? laps : []).map((l, i) => {
      const sec = l.moving_time || l.elapsed_time || 0, mi = l.distance > 0 ? l.distance / 1609.344 : (l.average_speed || 0) * sec / 1609.344;
      return { i, sec, pace: mi > 0 ? sec / mi : 0, hr: l.average_heartrate || 0, at: [l.start_index, l.end_index] };
    }).filter((l) => l.pace > 0 && l.pace <= cut && l.sec >= set.min * 42 && l.sec <= set.min * 81);
    let best = [];
    const speed = (x) => x.reduce((t, l) => t + 1 / l.pace, 0) / x.length;
    all.forEach((_, from) => {
      const run = [];
      for (const l of all.slice(from)) if (run.length < set.n && (!run.length || l.i - run.at(-1).i > 1)) run.push(l);
      if (run.length > best.length || (run.length === best.length && speed(run) > speed(best))) best = run;
    });
    return best;
  }
  const findReps = (laps, s, P) => pickReps(laps, s, P).map((l) => [Math.round(l.pace), Math.round(l.hr)]);
  /** Where those reps sit in the recording: [first, last] positions. */
  const repSpans = (laps, s, P) => pickReps(laps, s, P).map((l) => l.at).filter(([x, y]) => x >= 0 && y > x);
  /** The fastest stretch of whole laps that adds up to about 5 kilometers, as [[seconds for 5 km, heart rate]], or []. */
  function findTest(laps) {
    const all = (Array.isArray(laps) ? laps : []).map((l) => ({ sec: l.moving_time || l.elapsed_time || 0, m: l.distance || 0, hr: l.average_heartrate || 0 })).filter((l) => l.sec > 0 && l.m > 0);
    let best = null;
    all.forEach((_, i) => {
      let sec = 0, m = 0, beat = 0;
      for (const l of all.slice(i)) {
        sec += l.sec; m += l.m; beat += l.hr * l.sec; if (m > 5400) break;
        if (m >= 4750) { const five = sec * Math.pow(5000 / m, 1.06); if (five > 780 && five < 3600 && (!best || five < best[0])) best = [Math.round(five), Math.round(beat / sec)]; }
      }
    });
    return best ? [best] : [];
  }
  /** How far a 5K puts her from the race her paces come from, in percent. */
  const fitOf = (profile, sec) => Math.round((raceTime(sec, DIST["5k"], HALF_MI) / raceTime(profile.raceSec, DIST[profile.raceDist], HALF_MI) - 1) * 1000) / 10;
  /** The same from an ordinary run: pace in seconds a mile, how it felt to talk, and heart rate if her limit is known.
      Nearer her limit means that pace is nearer the one she could race for an hour. */
  function fitFromRun(profile, sec, hr, limit, talk) {
    if (!(sec > 300 && sec < 1500)) return null;
    const said = { full: 0.81, short: 0.92, none: 1 }[talk], beat = hr > 90 && limit > 120 && hr / limit > 0.78 && hr / limit < 1.06 ? 1 - 1.2 * (1 - hr / limit) : null;
    const share = beat && said ? (beat + said) / 2 : beat || said; if (!share) return null;
    const plain = paces({ ...profile, fit: 0, repAdj: 0 });
    return Math.max(-3, Math.min(16, Math.round((sec * share / plain.threshold - 1) * 1000) / 10));
  }
  const REP_GRACE = 3, EASY_GRACE = 10; // seconds a mile a watch can be off by
  const repIs = (sec, [fast, slow]) => (sec < fast - REP_GRACE ? "fast" : sec > slow + REP_GRACE ? "slow" : "ok");
  const names = (n) => (n.length > 3 ? `${n.length} reps were` : n.length > 1 ? `Reps ${n.slice(0, -1).join(", ")} and ${n.at(-1)} were` : `Rep ${n[0]} was`);
  /** What to say about a finished run. r is what was asked: { t, p: [fast, slow], m: minutes, n, r: reps }.
      ran is { min, mi }. kept: she held the pace the day asked for. null: nothing to compare. */
  function judge(r, ran) {
    if (!r || !ran || r.t === "race") return null;
    const short = ran.min > 0 && ran.min < r.m * 0.75;
    if (isReps(r.t)) {
      if (!r.r || !r.r.length) {
        if (short) return { head: "Cut short", say: "That still counts. Carry on with the next one.", kept: false };
        // No laps: all we can compare is the whole run, warm-up and rests included.
        const all = ran.mi > 0 && ran.min > 0 ? ran.min * 60 / ran.mi : 0, plan = r.mi > 0 ? r.m * 60 / r.mi : 0; if (!all || !plan) return null;
        const off = (all - plan) / plan, kept = Math.abs(off) <= 0.06;
        return { head: kept ? "About right overall" : off < 0 ? "Fast overall" : "Slower overall", kept, rough: true,
          say: kept ? "Your average for the whole run matches the plan. With laps I could check each rep too." : off < 0 ? "The whole run was quicker than planned. Slow the warm-up and the reps, so you finish able to do two more." : "The whole run was slower than planned. A longer rest, heat or hills can do that, so do not chase it." };
      }
      const is = r.r.map(([sec]) => repIs(sec, r.p)), at = (k) => is.flatMap((x, i) => (x === k ? [i + 1] : [])), ok = at("ok").length, fast = at("fast"), slow = at("slow");
      const seen = r.r.length < r.n ? ` Your watch recorded ${r.r.length} of the ${r.n} reps.` : "";
      const third = Math.max(1, Math.floor(r.r.length / 3)), avg = (l) => l.reduce((t, [x]) => t + x, 0) / l.length, drift = r.r.length > 2 ? Math.round(avg(r.r.slice(-third)) - avg(r.r.slice(0, third))) : 0;
      const high = r.z ? r.r.flatMap(([, h], i) => (h > r.z + 3 ? [i + 1] : [])) : [], hot = high.length;
      const fade = drift >= 8 ? ` You started about ${drift} seconds a mile faster than you finished, so begin slower.` : drift <= -8 && fast.length < r.r.length / 2 ? " You got faster as you went, which is a sign of good control." : "";
      const heart = hot >= r.r.length / 2 && hot ? ` Your heart went above ${Math.round(r.z)} bpm in ${hot} of them, so ease off next time even if the pace looks right.` : hot ? ` Your heart climbed above ${Math.round(r.z)} bpm in rep${hot > 1 ? "s" : ""} ${high.join(" and ")}, so start a little easier.` : "";
      return { head: `${ok} of ${r.n} on target`, kept: ok > r.n / 2,
        say: (fast.length && fast.length >= slow.length ? `${names(fast)} a bit fast. Next time, hold back so every rep feels the same.`
          : slow.length ? `${names(slow)} a bit slow. Heat, hills and tired legs all do that, so do not chase it.` : heart ? "The pace was right." : "Smooth and controlled. That is exactly how reps should go.") + fade + heart + seen,
        base: (fast.length && fast.length >= slow.length ? `${names(fast)} a bit fast. Next time, hold back so every rep feels the same.` : slow.length ? `${names(slow)} a bit slow. Heat, hills and tired legs all do that, so do not chase it.` : "Every rep was smooth and controlled. That is exactly how reps should go.") + fade + seen };
    }
    const pace = ran.mi > 0 && ran.min > 0 ? ran.min * 60 / ran.mi : 0, kept = pace > 0 && pace >= r.p[0] - EASY_GRACE;
    if (pace && !kept) return { head: "A bit fast", say: r.t === "longrun" ? "Slow long runs work better. Save the speed for your rep days." : "Easy days are for recovering. Slow down until you can chat in full sentences, and the reps will feel better.", kept };
    if (short) return { head: "Cut short", say: "That still counts. Carry on with the next one.", kept };
    if (ran.min > r.m * 1.3 && ran.min > r.m + 10) return { head: "Longer than planned", say: "The plan is enough on its own. Save the extra for the big days.", kept };
    return pace ? { head: "On target", say: r.h && ran.hr > r.h + 5 ? `Right pace, but your heart was working harder than an easy run needs. Aim for under ${Math.round(r.h)} bpm and slow down if it climbs.` : r.t === "longrun" ? "Slow and steady, just as planned." : "Nice and easy, just as planned.", base: r.t === "longrun" ? "Slow and steady, just as planned." : "Nice and easy, just as planned.", kept } : null;
  }

  // ---- sleep, HRV and resting heart rate ----
  /** list: [{ d: date, v: HRV, r: resting heart rate, s: hours slept }]. Compares today with her own last 60 days.
      Gives { now, v, r, s: { x: today, lo, hi: her usual range, is: "ok" | "low" | "high" } or null, flags, easier, why }. */
  function ready(list, t) {
    const l = (list || []).filter((x) => x.d <= t && x.d >= add(t, -60)), now = l.find((x) => x.d === t) || {}, past = l.filter((x) => x.d < t);
    const look = (k, least, wide) => {
      const seen = past.map((x) => x[k]).filter((x) => x > 0), x = now[k] > 0 ? now[k] : 0; if (seen.length < 10) return x ? { x, lo: 0, hi: 0, is: "ok", soon: true } : null;
      const m = mean(seen), sd = Math.sqrt(mean(seen.map((q) => (q - m) ** 2))), w = Math.max(least(m), wide * sd), lo = m - w, hi = m + w;
      return { x, lo, hi, usual: m, is: !x ? "none" : x < lo ? "low" : x > hi ? "high" : "ok" };
    };
    const v = look("v", (m) => m * 0.12, 1.5), r = look("r", () => 5, 1.5), s = look("s", () => 1, 1.5), short = now.s > 0 && (now.s < 6 || (s && s.usual && now.s < s.usual - 1.5 && now.s < 7));
    if (s && s.x && !s.soon) s.is = short ? "low" : s.is === "high" ? "high" : "ok"; else if (s && short) s.is = "low";
    const flags = [short && "you slept less than you need", v && v.is === "low" && "your HRV is lower than usual", v && v.is === "high" && "your HRV is much higher than usual", r && r.is === "high" && "your resting heart rate is up"].filter(Boolean);
    const words = flags.length > 1 ? `${flags.slice(0, -1).join(", ")} and ${flags.at(-1)}` : flags[0] || "";
    return { v, r, s, flags, easier: flags.length > 0, ill: !!(r && r.is === "high" && flags.length > 1), why: words && words[0].toUpperCase() + words.slice(1) };
  }
  /** Her fitness score over time, from intervals.icu. list: [{ d, f: fitness, g: fatigue }]. null when there is none lately.
      taper: true in the last weeks before the race, when a small drop is the plan. */
  function fitness(list, t, taper) {
    const l = (list || []).filter((x) => x.f > 0 && x.d <= t && x.d >= add(t, -84)).sort((x, y) => (x.d < y.d ? -1 : 1)), now = l.at(-1); if (!now || between(now.d, t) > 4) return null;
    const want = add(t, -28), was = l.filter((x) => Math.abs(between(x.d, want)) <= 3).sort((x, y) => Math.abs(between(x.d, want)) - Math.abs(between(y.d, want)))[0];
    const x = Math.round(now.f), by = was ? x - Math.round(was.f) : null, form = now.g > 0 && now.f >= 15 ? (now.f - now.g) / now.f : null, up = (n) => `${Math.abs(n)} in four weeks`;
    const say = by === null ? "Four weeks of training will show which way it is going." : by >= 24 ? `Up ${up(by)}. That is a fast climb, so keep the easy days easy.` : by >= 2 ? `Up ${up(by)}. Your training is working.` : by <= -2 ? (taper ? `Down ${up(by)}, on purpose. You are resting for the race.` : `Down ${up(by)}. That is normal after easy weeks or a break, and it comes back.`) : "Steady for four weeks. You are holding on to what you built.";
    const legs = form === null ? "" : form > 0.05 ? "You are well rested right now." : form < -0.3 ? "You have done a lot lately, so take the easy days easy." : "Your training and rest are in balance.";
    return { x, by, say, legs, list: l.map((q) => [between(t, q.d) + 84, q.f]), top: x >= Math.round(Math.max(...l.map((q) => q.f))) && l.length > 40 && by >= 2 };
  }
  /** Five heart rate zones that agree with the limits used everywhere else in the app. */
  function hrZones(z) {
    if (!z) return []; const lo = Math.round(z.easy * 0.92), [a, b] = z.reps;
    return [["1", "Very easy", "Warming up, walking breaks", 0, lo - 1], ["2", "Easy", "Easy runs and long runs", lo, z.easy], ["3", "Steady", "Marathon pace", z.easy + 1, a - 1], ["4", "Reps", "Your rep days", a, b], ["5", "Hard", "5K tests and races only", b + 1, 0]].map(([n, name, use, from, to]) => ({ n, name, use, from, to }));
  }

  // ---- the Sunday review ----
  /** Puts one week into words. x: { planned, done, off: runs taken off while unwell, eased, miles, planMiles, lifts, liftsPlanned,
      items: [{ t, marks }] for finished runs, hard, easy: how many felt that way, felt: her word for the whole week, sleep, sleepUsual: hours or 0,
      next: { down, race, taper, test, base } or null }. Gives { head, open, well, watch, focus }. */
  function weekly(x) {
    const share = x.planned ? x.done / x.planned : 0, all = x.planned > 0 && x.done >= x.planned, n = x.next || {}, left = x.planned - x.done;
    const of = (f) => x.items.filter((q) => f(q.t)).flatMap((q) => q.marks), easy = of((t) => t === "easy" || t === "longrun"), reps = of(isReps), part = (l, k) => (l.length ? l.filter((m) => k.includes(m)).length / l.length : 0);
    const long = x.items.some((q) => q.t === "longrun"), test = x.items.some((q) => q.t === "test"), sick = x.off > 0 && x.done <= 1;
    const head = sick ? "A week to get well" : all ? "Every run done" : share >= 0.6 ? "A solid week" : x.done ? "You kept going" : "A quiet week";
    const open = sick ? "You rested when you needed to. That is part of training, and one week changes very little."
      : all ? `${x.done === 1 ? "The one run you had" : `All ${x.done} runs`}${x.liftsPlanned && x.lifts >= x.liftsPlanned ? " and every lift" : ""}, just as planned. I am so proud of you.`
      : x.done ? `${x.done} of ${x.planned} runs done. ${share >= 0.6 ? "That is how marathons get built, one normal week at a time." : "Some weeks are like that. What you did still counts."}` : "No runs this week, and that is okay. Nothing is lost, and we start again from here.";
    const well = reps.length >= 3 && part(reps, ["ok"]) >= 0.75 ? `Your reps. ${Math.round(part(reps, ["ok"]) * 100)}% were right on target, which takes real control.`
      : easy.length >= 2 && part(easy, ["ok"]) === 1 ? "You kept every easy run easy. Most runners never learn that."
      : test ? "You took your 5K test. Now your paces come from you and not from an old race."
      : long ? "You got your long run done. It is the most useful run of the week."
      : x.lifts ? `You lifted ${x.lifts === 1 ? "once" : x.lifts === 2 ? "twice" : `${x.lifts} times`}. Strong legs hold up late in a marathon.` : x.done ? "You got out the door. That is the hardest part." : "You came back to look at your plan. That is a good sign.";
    const over = x.planMiles > 0 && x.miles > x.planMiles * 1.25 && x.miles - x.planMiles > 4, tired = x.sleep > 0 && (x.sleep < 6.5 || (x.sleepUsual > 0 && x.sleep < x.sleepUsual - 0.6));
    const [watch, fix] = x.hard >= 2 ? [`${x.hard} runs felt too hard. That usually means too fast, or not enough rest.`, "Run everything a little slower than you want to."]
      : easy.length >= 2 && part(easy, ["fast", "hot"]) >= 0.5 ? ["Your easy runs were too hard, so your legs could not fully recover.", "Slow the easy runs down until you can chat."]
      : reps.length >= 3 && part(reps, ["fast", "hot"]) >= 0.3 ? ["Some reps were too fast. Faster is not better here.", "Begin each rep day slower than feels right."]
      : over ? ["You ran a lot more than planned. Extra miles are where injuries start.", "Do what is on the plan, and stop there."]
      : x.felt === "hard" ? ["You said the week was too much. That is good to know early.", "Keep it gentle for a few days, and make today easier whenever you need to."]
      : tired ? [`You slept about ${Math.floor(x.sleep + 1 / 120)} h ${String(Math.round(x.sleep * 60) % 60).padStart(2, "0")} a night. Training only works when you sleep.`, "Go to bed half an hour earlier on three nights."]
      : !sick && left >= 2 ? [`${left} runs did not happen. Do not try to make them up.`, "Pick your days on Sunday, and move runs if you need to."]
      : ["Nothing to fix. More weeks just like this one are what you need.", ""];
    const ahead = n.race ? "It is race week. Sleep, eat well and stay off your feet." : n.taper ? "The running gets shorter now so you arrive fresh. Trust it, even if you feel restless." : n.test ? "It is an easier week with a 5K test. Come to it rested." : n.down ? "It is an easier week on purpose, so let it be easy." : "";
    return { head, open, well, watch, focus: [ahead, fix && !n.race ? fix : ""].filter(Boolean).join(" ") || "Do the same again. Steady weeks are what make you faster." };
  }

  // ---- one whole run, minute by minute ----
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const mean = (l) => (l.length ? l.reduce((t, x) => t + x, 0) / l.length : 0);
  /** Turns a recording into about 150 points: { len: minutes, pts: [{ m, p: seconds a mile, h: bpm }], spans: [[from, to]] }.
      Pauses are cut out. 0 means there was no reading. null: nothing useful in it. */
  function trace(streams, spans) {
    const get = (k) => { const s = (Array.isArray(streams) ? streams : []).find((x) => x && x.type === k); return s && Array.isArray(s.data) ? s.data : null; };
    const T = get("time"), H = get("heartrate"), V = get("velocity_smooth"), M = get("distance"); if (!T || T.length < 60 || !(H || V || M)) return null;
    const at = [0]; for (let i = 1; i < T.length; i++) { const d = T[i] - T[i - 1]; at.push(at[i - 1] + (d > 0 && d <= 30 ? d : 0)); }
    const all = at.at(-1); if (!(all >= 300)) return null;
    const step = Math.max(15, all / 150), box = [...Array(Math.ceil(all / step))].map(() => ({ s: 0, m: 0, h: 0, hs: 0 }));
    for (let i = 1; i < T.length; i++) {
      const d = at[i] - at[i - 1]; if (!d) continue;
      const b = box[Math.min(box.length - 1, Math.floor(at[i - 1] / step))], go = M ? M[i] - M[i - 1] : V ? V[i] * d : 0, h = H ? +H[i] : 0;
      b.s += d; if (go > 0 && go < d * 9) b.m += go; if (h > 40 && h < 230) { b.h += h * d; b.hs += d; }
    }
    const pts = box.map((b, i) => ({ m: (i + 0.5) * step / 60, p: b.m / b.s > 0.9 ? Math.round(b.s / b.m * 1609.344) : 0, h: b.hs > b.s / 2 ? Math.round(b.h / b.hs) : 0 })).filter((x, i) => box[i].s > 0);
    // One odd reading should not make a peak.
    const calm = pts.map((x, i) => { const n = pts.slice(Math.max(0, i - 1), i + 2).map((q) => q.h).filter(Boolean).sort((q, z) => q - z); return { ...x, h: x.h && n.length === 3 ? n[1] : x.h }; });
    if (!calm.some((x) => x.h || x.p)) return null;
    return { len: all / 60, pts: calm, spans: (spans || []).filter(([x, y]) => x >= 0 && y > x && y <= at.length).map(([x, y]) => [at[x] / 60, at[Math.min(y, at.length - 1)] / 60]) };
  }
  /** What her heart did in one finished run. tr: from trace(), or null. r: what was asked. ran: { hr, min, mi }.
      o: { easy, reps: heart limits if known, race: minutes before planned race pace, feel }.
      Gives { heart, next: sentences, limit, good: share or null, drift: { from, by } or null, steady }. */
  function review(tr, r, ran, o) {
    o = o || {}; const set = isReps(r.t), top = Math.round((set ? r.z || o.reps : r.h || o.easy) || 0), min = (x) => plural(Math.max(1, Math.round(x)), "minute"), cause = "Heat, thirst, hills and tired legs all do that.";
    const out = (heart, next, more) => ({ heart, next: (o.feel === "hard" ? "You said it felt too hard, so take the next one gently. " : "") + next, limit: top, good: null, drift: null, steady: false, ...more });
    // Praise for the heart must not hide advice about the pace.
    const AGAIN = o.pace === "fast" ? (set ? "Start at the slow end of your pace. Your heart is ready, your legs need the control." : "Slow the pace a little, even though your heart coped.") : o.pace === "slow" ? "Same effort again. The pace will come." : "Do exactly this again.";
    if (r.t === "race" || r.t === "test") {
      const h = tr ? Math.max(0, ...tr.pts.map((x) => x.h)) : 0, x = tr ? tr.pts.filter((q) => q.p) : [], k = Math.floor(x.length / 3), d = r.t === "race" && k > 5 ? mean(x.slice(-k).map((q) => q.p)) / mean(x.slice(0, k).map((q) => q.p)) - 1 : 0;
      return out((h ? `It peaked at ${h} bpm. ` : ran.hr ? `It averaged ${Math.round(ran.hr)} bpm. ` : "") + "A high heart rate is right for a hard day like this." + (d > 0.05 ? " You slowed in the last third, which happens to most people." : d && d < 0.01 ? " You held your pace to the end, which is rare." : ""), "Take the next few days easy. This one takes time to recover from.");
    }
    if (set) {
      const hrs = (r.r || []).map(([, h]) => h), known = hrs.length > 1 && hrs.every((h) => h > 0);
      if (!known) {
        if (!tr || !tr.pts.some((x) => x.h)) return out(ran.hr ? `It averaged ${Math.round(ran.hr)} bpm over the whole run, rests included. With laps from your watch I can look at each rep.` : "I have no heart rate for this one, so go by feel: you should finish able to do two more reps.", "Keep every rep at the same effort.");
        const high = tr.pts.filter((x) => top && x.h > top + 3), m = high.length * tr.len / tr.pts.length;
        return out(!top ? `It peaked at ${Math.max(...tr.pts.map((x) => x.h))} bpm.` : m >= 2 ? `It was above ${top} bpm for about ${min(m)}. That is harder than these reps need.` : `It stayed under ${top} bpm. That is the right effort for reps.`, m >= 2 ? "Start the first rep slower, and let the later ones come to you." : AGAIN, { good: top ? 1 - high.length / tr.pts.length : null });
      }
      // The first rep always reads low while the heart catches up, so compare from the second one.
      const from = hrs.length > 3 ? 1 : 0, base = hrs[from], last = hrs.at(-1), by = Math.round(last - base), faster = r.r.at(-1)[0] < r.r[from][0] - 6, hot = top ? hrs.filter((h) => h > top + 3).length : 0;
      const at = hrs.findIndex((h, i) => i > from && h >= base + 5 && hrs.slice(i).every((q) => q >= base + 4)), drift = by >= 7 && !faster && at > 0 ? { by, rep: at + 1, from: tr && tr.spans.length === hrs.length ? tr.spans[at][0] : null, to: tr && tr.spans.length ? tr.spans.at(-1)[1] : 0 } : null;
      const drops = tr && tr.spans.length === hrs.length ? tr.spans.slice(0, -1).map(([, e], i) => { const pk = Math.max(0, ...tr.pts.filter((x) => x.h && x.m >= e - 1 && x.m <= e + 0.3).map((x) => x.h)), lo = tr.pts.filter((x) => x.h && x.m >= e && x.m <= tr.spans[i + 1][0] + 0.4).map((x) => x.h); return pk && lo.length ? pk - Math.min(...lo) : 0; }).filter((x) => x > 0) : [], drop = drops.length ? Math.round(mean(drops)) : 0;
      const range = top ? (hot ? `It was in a good range for ${hrs.length - hot} of ${hrs.length} reps and above ${top} bpm in ${hot === 1 ? `rep ${hrs.findIndex((h) => h > top + 3) + 1}` : `${hot} of them`}.` : `It stayed in a good range in every rep, under ${top} bpm.`) : `It averaged ${Math.round(mean(hrs))} bpm in the reps.`;
      const say = drift ? (drift.rep === hrs.length ? ` It jumped about ${by} beats in the last rep, at the same pace.` : ` It drifted up from rep ${drift.rep}, about ${by} beats higher by the end at the same pace.`) : by >= 7 && faster ? ` It rose ${by} beats toward the end because you sped up.` : hrs.length > 2 && !hot && Math.abs(by) <= 4 ? " It was steady from rep to rep, which is excellent." : "";
      const rest = drop >= 12 ? ` It dropped about ${drop} beats in each rest, so you recover well.` : drop && drop < 7 ? " It barely came down in the rests, a sign the reps were too hard." : "";
      return out(range + say + rest, hot >= hrs.length / 2 ? "Slow every rep by about 10 seconds a mile, and let your heart rate decide." : drift ? "Start the first reps at the slow end of your pace, so the last ones cost less." : hot ? "Start a little easier, so the last rep feels like the first." : by >= 7 && faster ? "Hold the same pace on every rep, and save the fast finish for a race." : AGAIN, { good: top ? 1 - hot / hrs.length : null, drift, steady: !drift && !hot && hrs.length > 2 && Math.abs(by) <= 4 });
    }
    // Easy and long runs. The first minutes are left out: hearts and wrist sensors both take a while to settle.
    const warm = tr ? Math.min(10, tr.len * 0.2) : 0, end = tr ? Math.min(tr.len, o.race > 0 ? o.race : tr.len) : 0, x = tr ? tr.pts.filter((q) => q.h && q.m >= warm && q.m <= end) : [];
    if (x.length < 12) {
      if (!ran.hr) return out("I have no heart rate for this one, so go by feel: you should be able to chat the whole way.", "Keep it chatty.");
      const over = top && ran.hr > top + 5;
      return out(`It averaged ${Math.round(ran.hr)} bpm. ${!top ? "" : over ? `That is above your easy limit of ${top}.` : `That is a good easy range for you, under ${top}.`}`.trim(), over ? `Slow down, or walk for a minute, when you pass ${top} bpm.` : AGAIN);
    }
    const part = (i) => x.slice(Math.floor(x.length * i / 3), Math.floor(x.length * (i + 1) / 3)), hr = (l) => mean(l.map((q) => q.h)), pc = (l) => mean(l.map((q) => q.p).filter(Boolean)), A = part(0), C = part(2);
    const base = hr(A), by = Math.round(hr(C) - base), quick = pc(A) && pc(C) ? pc(C) / pc(A) - 1 : 0, long = x.at(-1).m - x[0].m >= 18;
    let drift = null;
    if (long && by >= 6 && quick >= -0.02) {
      const i = x.findIndex((q, k) => q.h >= base + 4 && x.slice(k).filter((z) => z.h >= base + 3).length >= (x.length - k) * 0.8);
      drift = { by, from: x[Math.max(0, i)].m, to: end };
    }
    const high = top ? x.filter((q) => q.h > top + 2) : [], good = top ? 1 - high.length / x.length : null, over = high.length * tr.len / tr.pts.length, steady = long && Math.abs(by) <= 4;
    const early = end < tr.len - 1, whole = early ? "until your race pace part" : "the whole way";
    const range = !top ? `It averaged ${Math.round(hr(x))} bpm once you were warm.` : good >= 0.98 ? `It stayed in your easy range, under ${top} bpm, ${whole}.` : good >= 0.5 ? `It was in your easy range, under ${top} bpm, for ${Math.round(good * 100)}% of ${early ? "the easy part" : "the run"}.` : `It was above your easy limit of ${top} bpm for about ${min(over)}.`;
    const say = drift ? ` It started drifting up around minute ${Math.round(drift.from)}, and ended about ${by} beats higher ${quick > 0.03 ? "even though you slowed down" : "at the same pace"}. ${cause}` : by >= 6 && long ? ` It rose about ${by} beats because you sped up.` : steady && (good === null || good >= 0.85) ? (early ? " It was steady too, which is excellent. A climb during race pace is normal." : " It was steady from start to finish, which is excellent.") : "";
    const next = good !== null && good < 0.5 ? `Slow down, or walk for a minute, whenever you pass ${top} bpm. Slower is the right pace for easy days.` : drift ? (r.t === "longrun" ? "Run the first 20 minutes slower than you want to, and drink early." : "Start a little slower, especially on a warm day.") : by >= 6 && long ? "Keep the same easy pace to the end. The fast days come soon enough." : good !== null && good < 0.85 ? `Ease off when you get close to ${top} bpm.` : AGAIN;
    return out(range + say, next, { good, drift, steady });
  }

  // ---- her period, if she chooses to keep track ----
  /** From the first days she logged: the usual gap, when the next one is likely, and how sure that is.
      A guess for planning lighter runs, nothing more. */
  function cycle(starts, t) {
    const s = [...new Set(starts || [])].filter((d) => /^\d{4}-\d\d-\d\d$/.test(d) && d <= t).sort(), last = s.at(-1); if (!last) return null;
    const gaps = s.slice(1).map((d, i) => between(s[i], d)).filter((g) => g >= 18 && g <= 50).slice(-6), since = between(last, t);
    const usual = gaps.length ? Math.round(middle(gaps)) : 28, wide = gaps.length < 2 ? 3 : Math.max(2, Math.ceil((Math.max(...gaps) - Math.min(...gaps)) / 2));
    const next = add(last, usual), from = add(next, -Math.min(wide, 4)), to = add(next, Math.min(wide, 4)), clear = wide <= 5;
    return { last, since, usual, known: gaps.length > 0, clear, next, from, to, soon: clear && t >= add(from, -1) && t <= to, late: since > 90 };
  }

  // ---- every workout together ----
  /** How one finished workout went: a list of "ok", "fast" (too hard) and "slow", one for each rep, or one for the run. */
  function marks(x) {
    if (isReps(x.t)) return (x.r || []).map(([sec, hr]) => { const k = repIs(sec, x.p); return k === "ok" && x.z && hr > x.z + 3 ? "hot" : k; });
    if (x.t !== "easy" && x.t !== "longrun") return [];
    const sec = x.mi > 0 && x.min > 0 ? x.min * 60 / x.mi : 0; if (!sec) return [];
    // Going slower than asked is never a problem on an easy day.
    return [sec < x.p[0] - EASY_GRACE ? "fast" : x.h && x.hr > x.h + 5 ? "hot" : "ok"];
  }
  /** Where she runs too hard and where she shines. list: finished workouts, oldest first. */
  function report(list) {
    const kinds = ["easy", "longrun", "short", "medium", "long"].map((t) => {
      const of = list.filter((x) => x.t === t).map((x) => ({ ...x, marks: marks(x) })).filter((x) => x.marks.length), all = of.flatMap((x) => x.marks), n = all.length; if (!n) return null;
      const share = (k) => all.filter((m) => k.includes(m)).length, hrs = of.flatMap((x) => (isReps(t) ? x.r.map(([, h]) => h) : [x.hr])).filter((h) => h > 0);
      const secs = of.flatMap((x) => (isReps(t) ? x.r.map(([s]) => s) : [x.min * 60 / x.mi]));
      return { t, n, days: of.length, ok: share(["ok"]), over: share(["fast", "hot"]), fast: share(["fast"]), hot: share(["hot"]), slow: share(["slow"]), pace: Math.round(secs.reduce((q, s) => q + s, 0) / n), p: of.at(-1).p, hr: hrs.length ? Math.round(hrs.reduce((q, h) => q + h, 0) / hrs.length) : 0 };
    }).filter(Boolean);
    // Nothing is called a habit before there are a few to look at.
    const some = kinds.filter((k) => k.n >= (isReps(k.t) ? 6 : 3)), top = (f, min) => some.filter((k) => f(k) >= min).sort((x, y) => f(y) - f(x))[0] || null;
    const over = top((k) => k.over / k.n, 0.3), best = top((k) => k.ok / k.n, 0.7), slow = top((k) => k.slow / k.n, 0.4);
    const sets = list.filter((x) => isReps(x.t) && x.r && x.r.length > 2), drift = sets.length >= 2 ? Math.round(sets.reduce((q, x) => { const k = Math.max(1, Math.floor(x.r.length / 3)), m = (l) => l.reduce((v, [s]) => v + s, 0) / l.length; return q + m(x.r.slice(-k)) - m(x.r.slice(0, k)); }, 0) / sets.length) : null;
    return { kinds, over, best: best === over ? null : best, slow, drift };
  }

  const TAG = "five-bridges-";
  function icuEvents(weeks, P, from, to) {
    return weeks.flatMap((w) => w.sessions).filter((s) => s.date >= from && s.date <= to && s.type !== "race").map((s) => ({
      category: "WORKOUT", type: "Run", start_date_local: `${s.date}T00:00:00`, external_id: TAG + s.id,
      name: s.title[0].toUpperCase() + s.title.slice(1), description: icuText(s, P), moving_time: s.min * 60, target: "PACE",
    }));
  }

  root.Plan = { RACE, BLOCK_WEEKS, BLOCK_START, DIST, FULL_MI, TYPES, PHASES, TAG, ymd, day, add, monday, between, paces, mmss, hmm,
    paceText, durText, target, findReps, findTest, fitOf, fitFromRun, repIs, judge, marks, report, cycle, repSpans, trace, review, ready, fitness, weekly, hrZones, levelOn, progress, checkin, heart, raceTime, build, tell, miles, bars, lines, icuText, icuEvents, isReps };
  if (typeof module !== "undefined") module.exports = root.Plan;
})(typeof window !== "undefined" ? window : globalThis);
