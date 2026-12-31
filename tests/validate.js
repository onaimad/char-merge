const { ELEMENTS, RECIPES, MISSION_SIZE, STARTERS, UNLOCK_GROUPS, MISSION_BANDS, MISSION_OF } = require('../data.js');

const errors = [];
const chars = Object.keys(ELEMENTS);
const bases = chars.filter((c) => ELEMENTS[c].base);
const crafted = chars.filter((c) => !ELEMENTS[c].base);

for (const [char, data] of Object.entries(ELEMENTS)) {
  if (!data.pinyin) errors.push(`${char}: missing pinyin`);
  if (!data.meaning) errors.push(`${char}: missing meaning`);
  if (data.simp && data.simp === char) errors.push(`${char}: simp field duplicates the traditional char`);
}

const pairSeen = new Set();
const available = new Set(bases);

for (const r of RECIPES) {
  for (const key of [r.a, r.b, r.result]) {
    if (!ELEMENTS[key]) errors.push(`Recipe ${r.a}+${r.b}->${r.result}: unknown element ${key}`);
  }
  const pair = [r.a, r.b].sort().join('+');
  if (pairSeen.has(pair)) errors.push(`Duplicate recipe pair: ${pair}`);
  pairSeen.add(pair);
  if (ELEMENTS[r.result] && ELEMENTS[r.result].base) {
    errors.push(`${r.result}: a base element cannot be a recipe result`);
  }
  if (!available.has(r.a)) errors.push(`${r.a} used before it is discoverable (recipe -> ${r.result})`);
  if (!available.has(r.b)) errors.push(`${r.b} used before it is discoverable (recipe -> ${r.result})`);
  available.add(r.result);
}

for (const c of crafted) {
  if (!available.has(c)) errors.push(`${c}: crafted element never produced by any recipe`);
}

const grouped = [...STARTERS, ...UNLOCK_GROUPS.flatMap((g) => g.elements)];
for (const b of bases) {
  if (!grouped.includes(b)) errors.push(`${b}: base element missing from progression config`);
}
for (const c of grouped) {
  if (!ELEMENTS[c]) errors.push(`Unknown element in progression config: ${c}`);
  else if (!ELEMENTS[c].base) errors.push(`${c}: non-base element in progression config`);
}
if (new Set(grouped).size !== grouped.length) errors.push('Duplicate element in progression config');
for (const g of UNLOCK_GROUPS) {
  if (!Number.isInteger(g.mission) || g.mission < 1) errors.push(`Invalid mission number in unlock group: ${g.mission}`);
}

const bandSeen = new Set();
MISSION_BANDS.forEach((band, index) => {
  band.forEach((c) => {
    if (!ELEMENTS[c]) errors.push(`Mission band ${index + 1}: unknown element ${c}`);
    else if (ELEMENTS[c].base) errors.push(`Mission band ${index + 1}: base element ${c} cannot be a discovery`);
    if (bandSeen.has(c)) errors.push(`${c}: assigned to more than one mission band`);
    bandSeen.add(c);
  });
});
for (const c of crafted) {
  if (!bandSeen.has(c)) errors.push(`${c}: crafted element missing from mission bands`);
}

const numMissions = Math.ceil(crafted.length / MISSION_SIZE);
const simulated = new Set();
const currentMission = () => Math.min(Math.floor(simulated.size / MISSION_SIZE) + 1, numMissions);
const isBaseUnlocked = (c) => STARTERS.includes(c)
  || UNLOCK_GROUPS.some((g) => g.elements.includes(c) && simulated.size >= g.mission * MISSION_SIZE);
let changed = true;
while (changed) {
  changed = false;
  for (const r of RECIPES) {
    if (simulated.has(r.result)) continue;
    if (MISSION_OF[r.result] > currentMission()) continue;
    const okA = ELEMENTS[r.a].base ? isBaseUnlocked(r.a) : simulated.has(r.a);
    const okB = ELEMENTS[r.b].base ? isBaseUnlocked(r.b) : simulated.has(r.b);
    if (okA && okB) {
      simulated.add(r.result);
      changed = true;
    }
  }
}
if (simulated.size !== crafted.length) {
  errors.push(`Progression deadlock: only ${simulated.size}/${crafted.length} characters reachable`);
}

const traditional = chars.filter((c) => ELEMENTS[c].simp);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`OK: ${chars.length} elements (${bases.length} base, ${crafted.length} crafted), ${RECIPES.length} recipes.`);
console.log(`Progression: ${STARTERS.length} starters, ${UNLOCK_GROUPS.length} unlock groups, mission size ${MISSION_SIZE}, ${numMissions} missions.`);
console.log(`Frequency bands: ${MISSION_BANDS.map((b, i) => `M${i + 1}=${b.length}`).join(', ')}.`);
console.log(`Simulation: all ${simulated.size} characters reachable without deadlock.`);
console.log(`Traditional-form elements with simplified reference: ${traditional.length}.`);
