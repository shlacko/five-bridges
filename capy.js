/* The capybara. One jointed drawing; the pose name picks props and the CSS
   animation (see "capybara" in app.css). Poses: easy, reps, longrun, race,
   lift, cheer, bath, sleep. */
window.Capy = (function () {
  "use strict";
  const limb = (cls, x, y, d, far, paw) => `<g transform="translate(${x} ${y})"><g class="${cls}"><path class="o" d="${d}"/><path class="f${far ? " far" : ""}" d="${d}"/>${paw}</g></g>`;
  const ARM = "M0 0Q5 15 -5 28", LEG = "M0 0Q3 12 0 23H-9";
  const hand = '<ellipse class="paw" cx="-6" cy="31" rx="9" ry="8"/>', foot = "";
  const eye = { open: '<g class="blink"><circle cx="101" cy="60" r="10" fill="#2b1613"/><circle cx="98" cy="56" r="3.8" fill="#fff"/><circle cx="104.500" cy="64" r="1.8" fill="#fff"/></g>',
    happy: '<path class="l" d="M91 63q10-13 20 0"/>', shut: '<path class="l" d="M91 59q10 9 20 0"/>',
    sad: '<g class="blink"><circle cx="101" cy="62" r="9" fill="#2b1613"/><circle cx="98" cy="59" r="3" fill="#fff"/></g>' };
  const BAND = { easy: "#4df3ff", reps: "#c8ff4d", longrun: "#ff9447", race: "#fff", lift: "#fff" };
  return function (pose, mood) {
    const face = pose === "sleep" || pose === "bath" ? "shut" : pose === "cheer" ? "happy" : mood < 2 ? "sad" : mood >= 4.5 ? "happy" : "open";
    const mouth = mood < 2 && pose !== "sleep" && pose !== "bath" ? "M46 91q8-8 17-1" : pose === "cheer" ? "M44 83q5 4 10-2q7 7 15 1q-4 12-13 11q-9-1-12-10z" : "M44 84q6 5 11-3q6 7 14 2";
    const run = ["easy", "reps", "longrun", "race"].includes(pose);
    return `<svg class="capy ${pose}" viewBox="0 0 220 214" aria-hidden="true">
      ${run ? `<g class="wind"><path d="M178 70h26M186 112h30M176 150h22"/></g>` : ""}
      <g class="whole">
        ${limb("arm a2", 90, 120, ARM, true, hand)}
        ${limb("leg l2", 99, 176, LEG, true, foot)}
        ${limb("leg l1", 137, 176, LEG, false, foot)}
        <path class="b" d="M86 96C68 122 64 164 84 180C104 193 146 193 161 176C178 148 160 104 141 86Z"/>
        <path fill="#f8e4bd" d="M88 104C74 126 70 160 86 176.500C97 183 112 184 122 182C121 152 113 122 105 103Z"/>
        <path class="t" d="M146 122l5 9M150 142l4 9M136 140l4 9M139 160l3 8"/>
        ${pose === "race" ? '<path d="M82 128l32-3 3 27-34 2z" fill="#fff" stroke="#3a1712" stroke-width="3"/><path d="M91 134l-1 14M97 137h12M98 144h10" stroke="#3a1712" stroke-width="3.500"/>' : ""}
        <g class="head">
          <ellipse class="b far" cx="88" cy="26" rx="11" ry="12"/>
          <ellipse class="b" cx="139" cy="33" rx="13" ry="14" transform="rotate(24 139 33)"/><ellipse cx="140" cy="35" rx="6" ry="8" fill="#f29c8e" transform="rotate(24 140 35)"/>
          <path class="b" d="M58 42C78 22 116 20 134 35C154 50 153 86 134 99C112 111 70 113 50 101C32 88 32 62 58 42Z"/>
          <path fill="#8a5b4c" d="M55.500 45C35 62 34 86 51 99.500C62 105 74 100 77 86C80 68 70 50 55.500 45Z"/>
          <circle cx="47" cy="66" r="3" fill="#3a1712"/><circle cx="58" cy="65" r="3" fill="#3a1712"/>
          <path class="l" d="${mouth}"${pose === "cheer" ? ' fill="#d9655b"' : ""}/>
          ${eye[face]}<ellipse cx="108" cy="79" rx="10" ry="5.500" fill="#f29c8e"/>
          <path class="l w" d="M36 78l-14-3M36 85l-14 1"/>
          ${BAND[pose] ? `<path d="M73 33C80 40 84 41 100 42C122 43 138 47 147 54" fill="none" stroke="#3a1712" stroke-width="13"/><path d="M73 33C80 40 84 41 100 42C122 43 138 47 147 54" fill="none" stroke="${BAND[pose]}" stroke-width="7.500"/>` : ""}
          ${pose === "bath" ? '<g class="yuzu"><circle class="b" cx="106" cy="12" r="12" style="fill:#ffb03a"/><path d="M107 1q7-7 13-2q-6 6-13 2z" fill="#7fae3f" stroke="#3a1712" stroke-width="2.500"/></g>' : ""}
          ${pose === "longrun" || pose === "reps" ? '<path class="drop" d="M160 40q8 10 0 14q-8-4 0-14z" fill="#9be8ff"/>' : ""}
        </g>
        ${pose === "lift" ? '<g class="bar"><path d="M30 0H190" stroke="#3a1712" stroke-width="9"/><path d="M30 0H190" stroke="#d9d9dc" stroke-width="4"/><g fill="#5b595e" stroke="#3a1712" stroke-width="3.500"><rect x="30" y="-24" width="13" height="48" rx="5"/><rect x="45" y="-17" width="10" height="34" rx="4"/><rect x="177" y="-24" width="13" height="48" rx="5"/><rect x="165" y="-17" width="10" height="34" rx="4"/></g></g>' : ""}
        ${limb("arm a1", 128, 120, ARM, false, hand)}
      </g>
      ${pose === "bath" ? '<path d="M44 142H190L178 200Q176 207 168 207H66Q58 207 56 200Z" fill="#a8693c" stroke="#3a1712" stroke-width="4"/><path d="M81 144l5 61M117 144v62M153 144l-5 61" stroke="#3a1712" stroke-width="2.500" opacity=".6"/><path d="M50 166H184" stroke="#e0c08a" stroke-width="6"/><ellipse cx="117" cy="142" rx="73" ry="9" fill="#9fe6ee" stroke="#3a1712" stroke-width="4"/><g class="steam"><path d="M170 124q-8-10 0-20t0-20"/><path d="M188 118q-7-8 0-17t0-17"/></g>' : ""}
      ${pose === "sleep" ? '<path d="M56 150C64 118 160 108 178 146L188 200Q188 207 180 207H56Q46 207 47 199Z" fill="#7f9fd0" stroke="#3a1712" stroke-width="4"/><path d="M57 148C84 160 146 158 176 144" fill="none" stroke="#e9f0ff" stroke-width="8"/><g class="zed" fill="none" stroke="#fff" stroke-width="4"><path d="M164 40h14l-14 16h14"/><path d="M188 14h11l-11 13h11"/></g>' : ""}
      ${pose === "cheer" ? '<g class="spark" fill="#ffd84d"><path d="M22 34l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/><path d="M196 58l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path d="M188 14l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"/></g>' : ""}
    </svg>`;
  };
})();
