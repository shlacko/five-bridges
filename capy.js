/* The capybara. One jointed drawing; the pose name picks props and the CSS
   animation (see "capybara" in app.css). Poses: easy, reps, longrun, race,
   lift, cheer, bath, sleep, stand. The third argument dresses him: { head, face,
   neck, body, feet, fur, pal }, each the name of something in CLOTHES, and tint,
   { name: colour }, for the pieces she has dyed. */
window.Capy = (function () {
  "use strict";
  const limb = (cls, x, y, d, far, paw) => `<g transform="translate(${x} ${y})"><g class="${cls}"><path class="o" d="${d}"/><path class="f${far ? " far" : ""}" d="${d}"/>${paw}</g></g>`;
  const ARM = "M0 0Q5 15 -5 28", LEG = "M0 0Q3 12 0 23H-9";
  const hand = '<ellipse class="paw" cx="-6" cy="31" rx="9" ry="8"/>';
  const eye = { open: '<g class="blink"><circle cx="101" cy="60" r="10" fill="#2b1613"/><circle cx="98" cy="56" r="3.8" fill="#fff"/><circle cx="104.500" cy="64" r="1.8" fill="#fff"/></g>',
    happy: '<path class="l" d="M91 63q10-13 20 0"/>', shut: '<path class="l" d="M91 59q10 9 20 0"/>',
    sad: '<g class="blink"><circle cx="101" cy="62" r="9" fill="#2b1613"/><circle cx="98" cy="59" r="3" fill="#fff"/></g>' };
  const BAND = { easy: "#4df3ff", reps: "#c8ff4d", longrun: "#ff9447", race: "#fff", lift: "#fff" };
  const K = 'stroke="#3a1712" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"', DARK = 'stroke="#3a1712" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const P = 'stroke="#3a1712" stroke-width="3"';
  const BODY = "M86 96C68 122 64 164 84 180C104 193 146 193 161 176C178 148 160 104 141 86Z";
  const cloth = (art) => (id) => `<clipPath id="${id}"><path d="${BODY}"/></clipPath><g clip-path="url(#${id})">${art}</g><path d="${BODY}" fill="none" ${K}/>`;
  const shoe = (c, sole) => `<path d="M9 13Q12 28 5 29H-19Q-26 27-20 20Q-10 18-7 11Z" fill="${c}" ${K}/><path d="M-20 29H7" stroke="${sole}" stroke-width="4"/>`;
  const flower = (x, y, c) => `<g transform="translate(${x} ${y})"><g fill="${c}" stroke="#3a1712" stroke-width="2.500">${[0, 72, 144, 216, 288].map((r) => `<circle cy="-6.500" r="5.500" transform="rotate(${r})"/>`).join("")}</g><circle r="4" fill="#ffd84d"/></g>`;
  const star = (x, y, r) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1L.3-.4 1-.3.5.2.6.9 0 .6-.6.9-.5.2-1-.3-.3-.4Z" fill="#ff5f9e" stroke="#3a1712" stroke-width="${4 / r}" stroke-linejoin="round"/>`;
  // slot, name, price in coins, drawing. No price: it cannot be bought.
  const CLOTHES = {
    bandana: ["neck", "Bandana", 80, `<path d="M74 104L118 114L88 140Z" fill="#e5484d" ${K}/><path d="M73 104Q108 122 151 98" stroke-width="17" ${DARK}/><path d="M73 104Q108 122 151 98" stroke="#e5484d" stroke-width="9" fill="none" stroke-linecap="round"/>`],
    socks: ["feet", "Wool socks", 80, `<path d="M9 5Q12 28 4 28H-16Q-23 25-16 18Q-9 16-8 5Z" fill="#fff" ${K}/><path d="M-6 9H8M-7 14H8" stroke="#e5484d" stroke-width="3"/>`],
    bow: ["neck", "Bow tie", 100, `<path d="M88 112L68 100V126ZM88 112L108 101V127Z" fill="#8f7bff" ${K}/><circle cx="88" cy="113" r="6" fill="#b3a5ff" ${K}/>`],
    party: ["head", "Party hat", 110, `<path d="M76 34L106-16L130 40Q102 28 76 34Z" fill="#4df3ff" ${K}/><path d="M88 16l32 10M97 2l17 6" stroke="#ff5f9e" stroke-width="6"/><circle cx="106" cy="-16" r="8" fill="#ffd84d" ${K}/>`],
    shades: ["face", "Sunglasses", 120, `<path d="M116 55L146 48" ${K}/><path d="M84 50h34q2 24-15 25q-19 0-19-25z" fill="#161516" ${K}/><path d="M91 56h8" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/><path d="M70 54q-5 1-6 12q6 6 10-2l10-10z" fill="#161516" ${K}/>`],
    scarf: ["neck", "Scarf", 120, `<path d="M72 106Q108 122 152 98" stroke-width="22" ${DARK}/><path d="M92 114l-4 36 16 1 2-36z" fill="#4df3ff" ${K}/><path d="M72 106Q108 122 152 98" stroke="#4df3ff" stroke-width="14" fill="none" stroke-linecap="round"/>`],
    specs: ["face", "Round glasses", 140, `<path d="M117 57L145 49M85 58h-5" ${K} fill="none"/><circle cx="101" cy="60" r="16" fill="rgb(255 255 255/.22)" ${K}/><ellipse cx="72" cy="60" rx="8" ry="13" fill="rgb(255 255 255/.22)" ${K}/>`],
    tee: ["body", "Striped tee", 150, cloth('<path d="M50 90H190V154H50Z" fill="#fff"/><path d="M50 118Q115 128 190 110M50 134Q115 144 190 126M50 150Q115 160 190 142" stroke="#3b6fd8" stroke-width="7" fill="none"/>')],
    beanie: ["head", "Beanie", 150, `<path d="M62 40C64 4 128-2 143 42Z" fill="#ff9447" ${K}/><path d="M57 34Q100 24 148 40L147 54Q100 38 58 48Z" fill="#ffc08f" ${K}/><circle cx="103" cy="3" r="10" fill="#fff" ${K}/>`],
    pink: ["feet", "Pink racers", 160, shoe("#ff5f7e", "#fff")],
    cap: ["head", "Run cap", 180, `<path d="M64 38C68 8 128 6 142 46Z" fill="#fff" ${K}/><path d="M66 38Q100 32 142 46L141 51Q96 40 66 45L30 47Q26 38 42 36Z" fill="#c8ff4d" ${K}/>`],
    vest: ["body", "Neon vest", 200, cloth('<path d="M60 118Q110 128 175 104V160Q115 176 60 162Z" fill="#c8ff4d"/><path d="M60 140Q115 152 176 132" stroke="#111" stroke-width="7" fill="none"/>')],
    blue: ["feet", "Sky trainers", 220, shoe("#4d9dff", "#ffd84d")],
    flowers: ["head", "Flower crown", 240, `<path d="M62 40Q100 26 146 48" stroke-width="7" stroke="#5d8a45" fill="none"/>${flower(66, 38, "#fff")}${flower(84, 31, "#ff8fb3")}${flower(103, 30, "#ffb03a")}${flower(122, 34, "#fff")}${flower(140, 44, "#ff8fb3")}`],
    phones: ["head", "Headphones", 260, `<path d="M92 22Q132-8 143 50" stroke-width="14" ${DARK}/><path d="M92 22Q132-8 143 50" stroke="#f2f2f4" stroke-width="7" fill="none" stroke-linecap="round"/><ellipse cx="139" cy="62" rx="13" ry="17" fill="#8f7bff" ${K}/>`],
    rain: ["body", "Raincoat", 280, cloth('<path d="M50 80H190V174H50Z" fill="#ffd23f"/><path d="M106 90Q124 130 122 174" stroke="#c99a10" stroke-width="4" fill="none"/><circle cx="106" cy="126" r="4" fill="#3a1712"/><circle cx="110" cy="156" r="4" fill="#3a1712"/>')],
    stars: ["face", "Star shades", 300, `<path d="M118 56L146 48" ${K}/><path d="M86 58h-6" ${K}/>${star(101, 60, 20)}${star(71, 60, 13)}`],
    cowboy: ["head", "Cowboy hat", 320, `<path d="M72 40Q66-4 90 0Q102 10 114 2Q138 4 138 46Z" fill="#a8693c" ${K}/><path d="M73 34Q102 26 138 40" stroke="#e5484d" stroke-width="7" fill="none"/><path d="M34 34Q40 48 66 42Q104 32 142 50Q164 58 170 44Q160 48 146 42Q104 24 64 34Q46 40 34 34Z" fill="#c1824d" ${K}/>`],
    singlet: ["body", "Race singlet", 350, cloth('<path d="M50 80H190V158H50Z" fill="#ff9447"/><path d="M138 80Q158 120 150 160H190V80Z" fill="#fff"/>')],
    crown: ["head", "Liberty crown", 500, `<path d="M62 40L48 8L76 26L82-8L98 20L116-8L121 23L148 4L143 46Q100 28 62 40Z" fill="#7fd6b4" ${K}/><path d="M60 40Q100 26 146 46" stroke-width="13" ${DARK}/><path d="M60 40Q100 26 146 46" fill="none" stroke="#a5ecd0" stroke-width="7" stroke-linecap="round"/>`],
    gold: ["feet", "Gold racers", 700, shoe("#ffd84d", "#fff")],
    bucket: ["head", "Bucket hat", 170, `<path d="M68 36L76 6Q104-4 132 12L140 44Q104 26 68 36Z" fill="#3b6fd8" ${K}/><path d="M68 34Q104 24 140 42L160 60Q104 30 46 50Z" fill="#3b6fd8" ${K}/>`],
    hearts: ["face", "Heart glasses", 190, `<path d="M118 56L146 48" ${K}/><path d="M86 57h-5" ${K}/><path d="M101 78Q80 62 85 50Q92 41 101 51Q110 41 118 50Q122 62 101 78Z" fill="#ff5f9e" ${K}/><path d="M71 74Q58 62 61 51Q66 44 71 52Q77 44 81 51Q84 62 71 74Z" fill="#ff5f9e" ${K}/>`],
    boots: ["feet", "Rain boots", 210, `<path d="M10 1Q12 28 5 29H-19Q-26 27-20 20Q-9 18-9 2Z" fill="#ffd23f" ${K}/><path d="M-9 6H10" stroke="#fff" stroke-width="4"/>`],
    taxi: ["body", "Taxi tee", 270, cloth(`<path d="M50 80H190V160H50Z" fill="#ffc72e"/><path d="M50 128H190V146H50Z" fill="#fff"/><path d="${[0, 1, 2, 3, 4, 5, 6].map((i) => `M${58 + i * 18} 128h9v9h-9zM${67 + i * 18} 137h9v9h-9z`).join("")}" fill="#161516"/>`)],
    hoodie: ["body", "Hoodie", 340, cloth('<path d="M50 80H190V166H50Z" fill="#8f7bff"/><path d="M50 160Q115 172 190 152" stroke="#3a1712" stroke-width="3" fill="none"/><path d="M84 138H118L124 160H80Z" fill="rgb(0 0 0/.16)"/><path d="M92 108v18M104 109v16" stroke="#fff" stroke-width="4"/>')],
    cocoa: ["fur", "Cocoa coat", 250], honey: ["fur", "Honey coat", 250], storm: ["fur", "Storm coat", 300], snow: ["fur", "Snow coat", 400], blush: ["fur", "Blush coat", 450],
    duck: ["pal", "Duckling", 180, `<path d="M-15-12Q-8-4 14-14Q16 2 2 2Q-14 2-15-12Z" fill="#ffd23f" ${P}/><circle cx="-7" cy="-22" r="9.500" fill="#ffd23f" ${P}/><path d="M-15-23l-8 3 8 3z" fill="#ff9447" ${P}/><circle cx="-9" cy="-24" r="1.800" fill="#3a1712"/><path d="M-1-9q5 3 8-2" fill="none" ${P}/>`],
    frog: ["pal", "Frog", 220, `<path d="M-17-8Q-16-24 0-24Q16-24 17-8Q18 2 0 2Q-18 2-17-8Z" fill="#79b851" ${P}/><circle cx="-8" cy="-24" r="6" fill="#79b851" ${P}/><circle cx="8" cy="-24" r="6" fill="#79b851" ${P}/><circle cx="-8" cy="-24" r="2" fill="#3a1712"/><circle cx="8" cy="-24" r="2" fill="#3a1712"/><path d="M-9-11q9 7 18 0" fill="none" ${P}/>`],
    pigeon: ["pal", "City pigeon", 260, `<path d="M-14-16Q-8-24 0-18L18-6Q12 3-2 2Q-14 0-14-16Z" fill="#9aa3b2" ${P}/><path d="M-16-26Q-16-34-8-34Q0-33 0-22Q-4-13-14-15Z" fill="#4f8f7a" ${P}/><path d="M-16-29l-6 3 6 2z" fill="#e8d9c0" ${P}/><circle cx="-9" cy="-28" r="1.900" fill="#ffb03a" stroke="#3a1712"/><path d="M-3-10q8 6 15 3" fill="none" ${P}/>`],
    mini: ["pal", "Little cousin", 600, `<path d="M-10-6Q-6-22 6-20Q19-18 17-4Q16 2 4 2H-6Q-11 1-10-6Z" fill="#c18a5a" ${P}/><circle cx="4" cy="-32" r="3.500" fill="#96603f" ${P}/><path d="M-20-20Q-19-31-6-32Q8-32 8-22Q7-12-7-12Q-20-12-20-20Z" fill="#c18a5a" ${P}/><path d="M-20-20Q-19-28-13-29Q-9-21-13-13Q-20-14-20-20Z" fill="#8a5b4c"/><circle cx="-4" cy="-24" r="2" fill="#3a1712"/>`],
    medal: ["neck", "Finisher medal", 0, `<path d="M80 104L88 132L126 106" stroke-width="13" ${DARK}/><path d="M80 104L88 132L126 106" fill="none" stroke="#ff9447" stroke-width="7" stroke-linejoin="round"/><circle cx="87" cy="141" r="15" fill="#ffd84d" ${K}/><path d="M87 132l2.700 6 6.300.6-4.800 4.200 1.500 6.200-5.700-3.300-5.700 3.300 1.500-6.200-4.800-4.200 6.300-.6z" fill="#3a1712"/>`],
  };
  // The colour each piece is drawn in. Pieces listed here can be dyed any colour in TINTS.
  const MAIN = { bandana: "#e5484d", socks: "#e5484d", bow: "#8f7bff", party: "#4df3ff", scarf: "#4df3ff", tee: "#3b6fd8", beanie: "#ff9447", cap: "#c8ff4d", vest: "#c8ff4d", phones: "#8f7bff", rain: "#ffd23f",
    singlet: "#ff9447", bucket: "#3b6fd8", hearts: "#ff5f9e", hoodie: "#8f7bff", boots: "#ffd23f" };
  const TINTS = { red: "#e5484d", orange: "#ff9447", yellow: "#ffd23f", lime: "#c8ff4d", aqua: "#4df3ff", blue: "#3b6fd8", violet: "#8f7bff", pink: "#ff5f9e", white: "#f2f2f4", black: "#38363b" };
  // Coats: fur, the far side, snout and paws, belly, markings.
  const FUR = { cocoa: ["#8d5b3d", "#6b432c", "#5a382c", "#e3c39a", "#6b432c"], honey: ["#e2ac5e", "#b98238", "#9c6a45", "#fff0cc", "#b98238"], snow: ["#eceef2", "#bfc6cf", "#b39c98", "#fff", "#bfc6cf"],
    storm: ["#8f97a3", "#6c7480", "#5b5f6b", "#dfe4ea", "#6c7480"], blush: ["#f0a3b5", "#cc7d92", "#b0677d", "#ffe6ec", "#cc7d92"] };
  let ids = 0;
  function Capy(pose, mood, wear) {
    const on = (slot) => { const k = wear && wear[slot], x = typeof k === "string" && Object.hasOwn(CLOTHES, k) && CLOTHES[k]; if (!x || x[0] !== slot) return "";
      const art = typeof x[3] === "function" ? x[3]("cl" + ++ids) : x[3], c = wear.tint && Object.hasOwn(wear.tint, k) && wear.tint[k];
      return MAIN[k] && typeof c === "string" && Object.hasOwn(TINTS, c) ? art.split(MAIN[k]).join(TINTS[c]) : art; };
    const coat = wear && typeof wear.fur === "string" && Object.hasOwn(FUR, wear.fur) ? FUR[wear.fur] : null;
    const hat = on("head"), foot = on("feet");
    const face = pose === "sleep" || pose === "bath" ? "shut" : pose === "cheer" ? "happy" : mood < 2 ? "sad" : mood >= 4.5 ? "happy" : "open";
    const mouth = mood < 2 && pose !== "sleep" && pose !== "bath" ? "M46 91q8-8 17-1" : pose === "cheer" ? "M44 83q5 4 10-2q7 7 15 1q-4 12-13 11q-9-1-12-10z" : "M44 84q6 5 11-3q6 7 14 2";
    const run = ["easy", "reps", "longrun", "race"].includes(pose);
    return `<svg class="capy ${pose}" viewBox="0 0 220 214" aria-hidden="true"${coat ? ` style="${["fur", "far", "paw", "belly", "mark"].map((n, i) => `--${n}:${coat[i]}`).join(";")}"` : ""}>
      ${run ? `<g class="wind"><path d="M178 70h26M186 112h30M176 150h22"/></g>` : ""}
      <g class="whole">
        ${limb("arm a2", 90, 120, ARM, true, hand)}
        ${limb("leg l2", 99, 176, LEG, true, foot)}
        ${limb("leg l1", 137, 176, LEG, false, foot)}
        <path class="b" d="M86 96C68 122 64 164 84 180C104 193 146 193 161 176C178 148 160 104 141 86Z"/>
        <path style="fill:var(--belly,#f8e4bd)" d="M88 104C74 126 70 160 86 176.500C97 183 112 184 122 182C121 152 113 122 105 103Z"/>
        <path class="t" d="M146 122l5 9M150 142l4 9M136 140l4 9M139 160l3 8"/>
        ${on("body")}${pose === "race" ? '<path d="M82 128l32-3 3 27-34 2z" fill="#fff" stroke="#3a1712" stroke-width="3"/><path d="M91 134l-1 14M97 137h12M98 144h10" stroke="#3a1712" stroke-width="3.500"/>' : ""}
        ${on("neck")}
        <g class="head">
          <ellipse class="b far" cx="88" cy="26" rx="11" ry="12"/>
          <ellipse class="b" cx="139" cy="33" rx="13" ry="14" transform="rotate(24 139 33)"/><ellipse cx="140" cy="35" rx="6" ry="8" fill="#f29c8e" transform="rotate(24 140 35)"/>
          <path class="b" d="M58 42C78 22 116 20 134 35C154 50 153 86 134 99C112 111 70 113 50 101C32 88 32 62 58 42Z"/>
          <path style="fill:var(--paw,#8a5b4c)" d="M55.500 45C35 62 34 86 51 99.500C62 105 74 100 77 86C80 68 70 50 55.500 45Z"/>
          <circle cx="47" cy="66" r="3" fill="#3a1712"/><circle cx="58" cy="65" r="3" fill="#3a1712"/>
          <path class="l" d="${mouth}"${pose === "cheer" ? ' fill="#d9655b"' : ""}/>
          ${eye[face]}<ellipse cx="108" cy="79" rx="10" ry="5.500" fill="#f29c8e"/>
          <path class="l w" d="M36 78l-14-3M36 85l-14 1"/>
          ${on("face")}${hat || !BAND[pose] ? hat : `<path d="M73 33C80 40 84 41 100 42C122 43 138 47 147 54" fill="none" stroke="#3a1712" stroke-width="13"/><path d="M73 33C80 40 84 41 100 42C122 43 138 47 147 54" fill="none" stroke="${BAND[pose]}" stroke-width="7.500"/>`}
          ${pose === "bath" && !hat ? '<g class="yuzu"><circle class="b" cx="106" cy="12" r="12" style="fill:#ffb03a"/><path d="M107 1q7-7 13-2q-6 6-13 2z" fill="#7fae3f" stroke="#3a1712" stroke-width="2.500"/></g>' : ""}
          ${pose === "longrun" || pose === "reps" ? '<path class="drop" d="M160 40q8 10 0 14q-8-4 0-14z" fill="#9be8ff"/>' : ""}
        </g>
        ${pose === "lift" ? '<g class="bar"><path d="M30 0H190" stroke="#3a1712" stroke-width="9"/><path d="M30 0H190" stroke="#d9d9dc" stroke-width="4"/><g fill="#5b595e" stroke="#3a1712" stroke-width="3.500"><rect x="30" y="-24" width="13" height="48" rx="5"/><rect x="45" y="-17" width="10" height="34" rx="4"/><rect x="177" y="-24" width="13" height="48" rx="5"/><rect x="165" y="-17" width="10" height="34" rx="4"/></g></g>' : ""}
        ${limb("arm a1", 128, 120, ARM, false, hand)}
      </g>
      ${pose === "bath" ? '<path d="M44 142H190L178 200Q176 207 168 207H66Q58 207 56 200Z" fill="#a8693c" stroke="#3a1712" stroke-width="4"/><path d="M81 144l5 61M117 144v62M153 144l-5 61" stroke="#3a1712" stroke-width="2.500" opacity=".6"/><path d="M50 166H184" stroke="#e0c08a" stroke-width="6"/><ellipse cx="117" cy="142" rx="73" ry="9" fill="#9fe6ee" stroke="#3a1712" stroke-width="4"/><g class="steam"><path d="M170 124q-8-10 0-20t0-20"/><path d="M188 118q-7-8 0-17t0-17"/></g>' : ""}
      ${pose === "sleep" ? '<path d="M56 150C64 118 160 108 178 146L188 200Q188 207 180 207H56Q46 207 47 199Z" fill="#7f9fd0" stroke="#3a1712" stroke-width="4"/><path d="M57 148C84 160 146 158 176 144" fill="none" stroke="#e9f0ff" stroke-width="8"/><g class="zed" fill="none" stroke="#fff" stroke-width="4"><path d="M164 40h14l-14 16h14"/><path d="M188 14h11l-11 13h11"/></g>' : ""}
      ${pose === "cheer" ? '<g class="spark" fill="#ffd84d"><path d="M22 34l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/><path d="M196 58l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path d="M188 14l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"/></g>' : ""}
      ${on("pal") ? `<g transform="translate(22 205)"><g class="pal">${on("pal")}</g></g>` : ""}
    </svg>`;
  }
  Capy.CLOTHES = Object.fromEntries(Object.entries(CLOTHES).map(([id, [slot, name, price]]) => [id, { id, slot, name, price, main: MAIN[id] || null }]));
  /** One piece of clothing on him, close up. */
  const VIEW = { head: "20 -22 145 131", face: "20 -8 145 117", neck: "50 72 130 118", body: "50 72 130 118", feet: "62 146 106 64", fur: "20 0 160 214", pal: "-6 162 56 50" };
  Capy.TINTS = TINTS;
  Capy.item = (id, tint) => { const { slot } = Capy.CLOTHES[id]; return Capy("stand", 4, { [slot]: id, tint }).replace('viewBox="0 0 220 214"', `viewBox="${VIEW[slot]}"`); };

  // Places he can stand in. They open by date, so training more never opens one sooner.
  const tree = (x, y, r, col) => `<path d="M${x} ${y}v${r * 1.6}" stroke="#4a2f22" stroke-width="${r / 4}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`;
  const CITY = "M0 120h28v-44h26v30h22v-58h24v70h30v-36h28v24h30v-62h26v60h30v-30h30v40h28v-54h26v60h30v140H0z";
  const land = (sky, city, hill, path, more) => `<svg class="scene" viewBox="0 0 358 270" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="358" height="270" fill="${sky}"/><path d="${CITY}" fill="${city}"/>${more}<path d="M0 196Q180 168 358 196V270H0z" fill="${hill}"/><path d="M0 232Q180 206 358 232V270H0z" fill="${path}"/></svg>`;
  const four = (a, b) => tree(28, 140, 34, a) + tree(84, 152, 26, b) + tree(286, 150, 28, b) + tree(334, 136, 36, a);
  const dots = (col, r) => `<g fill="${col}">${[[40, 40], [96, 70], [150, 30], [206, 60], [262, 28], [318, 66], [120, 110], [232, 104]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`;
  Capy.PLACES = [
    { id: "snow", name: "Snowy park", from: "", art: land("#4d6078", "#3d4e63", "#e6edf4", "#cfd9e3", four("#dfe9f2", "#f2f6fa") + dots("#fff", 3)) },
    { id: "bloom", name: "Spring blossom", from: "2027-04-01", art: land("#6c86a3", "#55708d", "#6f8f4c", "#a49a8c", four("#f3a9c4", "#f8c8d8") + dots("#f8c8d8", 3)) },
    { id: "night", name: "Summer night", from: "2027-07-05", art: land("#1c2340", "#2b3357", "#2f4a3a", "#55514f", '<circle cx="300" cy="46" r="20" fill="#ffe9a8"/>' + four("#2f5b43", "#3a6b4e") + dots("#ffe9a8", 1.6)) },
    { id: "fall", name: "Fall in the park", from: "2027-10-01", art: land("#3a4a5c", "#2c3947", "#5d6b3a", "#8c8378", four("#c8662c", "#e09a3a")) },
    { id: "finish", name: "Finish line", from: "2027-11-01", art: land("#46566b", "#38475a", "#5d6b3a", "#7d7670", '<path d="M62 210V52M296 210V52" stroke="#fff" stroke-width="9"/><rect x="54" y="36" width="250" height="40" rx="4" fill="#ff9447"/><path d="M118 48v17M118 49h12M118 57h9M140 48v17M150 65v-16l12 15v-16M172 48v17M193 50q-10-3-10 2q0 4 5 4.500q6 1 6 5q0 5-11 2M203 48v17M214 48v17M203 57h11M224 49h12M224 57h9M224 64h12M224 48v17" fill="none" stroke="#111" stroke-width="3.500"/>') },
  ];
  return Capy;
})();
