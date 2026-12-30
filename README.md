# Kontra: NYC Marathon

A simple training plan app for the 2027 New York City Marathon: base weeks, then an 18-week block, in the Norwegian singles style.

**Open it: https://shlacko.github.io/five-bridges/**

- One clear workout a day, with why it is there and how it should feel
- Planned against actual, rep by rep, and rep days that follow how the last ones felt
- A check-in that fits the paces to today, and faster ones as she gets fitter
- All past runs, best times and lifting twice a week
- A capybara who runs along, with a shop for his clothes. Coins come from following the plan, never from extra miles

Plain HTML, CSS and JavaScript with no build step. Data stays in the browser, plus one note in the user's own intervals.icu account when they connect it, so two phones can match. The `gh-pages` branch is the live site.

## Newer parts

- A graph of each finished run from intervals.icu, with a short reply on pace and heart rate.
- Heart rate zones, estimated or typed in under Settings.
- Recovery: sleep, HRV and resting heart rate from intervals.icu, and an optional easier day.
- Gym sessions with sets, rest, cues and weights.
- An optional period note. Those dates and the recovery numbers stay in the browser and are left out of backups and phone matching.
