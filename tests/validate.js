const { ELEMENTS, RECIPES } = require('../data.js');

const errors = [];
const chars = Object.keys(ELEMENTS);

for (const [char, data] of Object.entries(ELEMENTS)) {
  if (!data.pinyin) errors.push(`${char}: missing pinyin`);
  if (!data.meaning) errors.push(`${char}: missing meaning`);
  if (data.simp && data.simp === char) errors.push(`${char}: simp field duplicates the traditional char`);
}

const bases = chars.filter((c) => ELEMENTS[c].base);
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

const crafted = chars.filter((c) => !ELEMENTS[c].base);
for (const c of crafted) {
  if (!available.has(c)) errors.push(`${c}: crafted element never produced by any recipe`);
}

const traditional = chars.filter((c) => ELEMENTS[c].simp);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`OK: ${chars.length} elements (${bases.length} base, ${crafted.length} crafted), ${RECIPES.length} recipes.`);
console.log(`Traditional-form elements with simplified reference: ${traditional.length} (${traditional.join(' ')})`);
