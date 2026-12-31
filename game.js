const STORAGE_KEY = 'zihe.discovered.v1';
const ELEMENT_CHARS = Object.keys(ELEMENTS);
const BASE_CHARS = ELEMENT_CHARS.filter((c) => ELEMENTS[c].base);
const TOTAL = ELEMENT_CHARS.length;

const state = {
  discovered: new Set(BASE_CHARS),
  slots: [null, null],
  merging: false,
};

const ui = {
  basePanel: document.getElementById('base-panel'),
  discoveredPanel: document.getElementById('discovered-panel'),
  hiddenCount: document.getElementById('hidden-count'),
  slots: [document.getElementById('slot-0'), document.getElementById('slot-1')],
  result: document.getElementById('result-slot'),
  message: document.getElementById('message'),
  details: document.getElementById('details'),
  progressText: document.getElementById('progress-text'),
  progressFill: document.getElementById('progress-fill'),
  contentInfo: document.getElementById('content-info'),
};

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    for (const char of saved) {
      if (ELEMENTS[char] && !ELEMENTS[char].base) state.discovered.add(char);
    }
  } catch (err) {
    state.discovered = new Set(BASE_CHARS);
  }
}

function saveProgress() {
  try {
    const crafted = [...state.discovered].filter((c) => !ELEMENTS[c].base);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(crafted));
  } catch (err) {
    return;
  }
}

function elementButton(char) {
  const data = ELEMENTS[char];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'element';
  btn.draggable = true;
  btn.dataset.char = char;
  const badge = data.simp ? '<span class="badge" title="Has a different simplified form">繁</span>' : '';
  btn.innerHTML = `<span class="char">${char}</span><span class="pinyin">${data.pinyin}</span>${badge}`;
  btn.title = data.simp
    ? `${char} · ${data.pinyin} · ${data.meaning} (simplified: ${data.simp})`
    : `${char} · ${data.pinyin} · ${data.meaning}`;
  btn.addEventListener('click', () => addToSlots(char));
  btn.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('text/plain', char);
    event.dataTransfer.effectAllowed = 'copy';
  });
  return btn;
}

function renderPanel() {
  ui.basePanel.replaceChildren(...BASE_CHARS.map(elementButton));
  const crafted = [...state.discovered]
    .filter((c) => !ELEMENTS[c].base)
    .sort((a, b) => ELEMENTS[a].pinyin.localeCompare(ELEMENTS[b].pinyin));
  ui.discoveredPanel.replaceChildren(...crafted.map(elementButton));
  const hidden = TOTAL - state.discovered.size;
  ui.hiddenCount.textContent = hidden === 0
    ? 'Every element discovered — 你太厲害了!'
    : `${hidden} element${hidden === 1 ? '' : 's'} still hidden — keep merging!`;
}

function renderSlots() {
  ui.slots.forEach((slotEl, i) => {
    const char = state.slots[i];
    slotEl.replaceChildren();
    slotEl.classList.toggle('filled', Boolean(char));
    const span = document.createElement('span');
    if (char) {
      span.className = 'char';
      span.textContent = char;
    } else {
      span.className = 'placeholder';
      span.textContent = '+';
    }
    slotEl.append(span);
  });
}

function renderProgress() {
  ui.progressText.textContent = `${state.discovered.size} / ${TOTAL} elements discovered`;
  ui.progressFill.style.width = `${(state.discovered.size / TOTAL) * 100}%`;
}

function renderAll() {
  renderPanel();
  renderSlots();
  renderProgress();
}

function addToSlots(char) {
  if (state.merging) return;
  const index = state.slots.indexOf(null);
  if (index === -1) return;
  state.slots[index] = char;
  renderSlots();
  maybeMerge();
}

function maybeMerge() {
  if (state.slots[0] && state.slots[1]) {
    state.merging = true;
    setTimeout(attemptMerge, 450);
  }
}

function findRecipe(a, b) {
  return RECIPES.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
}

function attemptMerge() {
  const [a, b] = state.slots;
  const recipe = findRecipe(a, b);
  state.slots = [null, null];
  renderSlots();
  state.merging = false;
  if (!recipe) {
    showFailure();
    return;
  }
  const isNew = !state.discovered.has(recipe.result);
  state.discovered.add(recipe.result);
  saveProgress();
  showResult(recipe.result, `${a} + ${b} = ${recipe.result}`, isNew);
  renderAll();
}

function showResult(char, formula, isNew) {
  ui.result.replaceChildren();
  const span = document.createElement('span');
  span.className = 'char pop';
  span.textContent = char;
  ui.result.append(span);
  ui.message.textContent = isNew ? 'New discovery!' : 'Combined — already in your collection.';
  ui.message.className = isNew ? 'success' : '';
  const data = ELEMENTS[char];
  const simpLine = data.simp ? `<p class="simp">Simplified form: ${data.simp}</p>` : '';
  const noteLine = data.note ? `<p class="note">${data.note}</p>` : '';
  ui.details.innerHTML = `
    <div class="detail-char">${char}</div>
    <div class="detail-body">
      <p class="pinyin">${data.pinyin}</p>
      <p class="meaning">${data.meaning}</p>
      ${simpLine}
      ${noteLine}
      <p class="formula">${formula}</p>
    </div>`;
}

function showFailure() {
  ui.result.replaceChildren();
  const span = document.createElement('span');
  span.className = 'char wrong shake';
  span.textContent = '×';
  ui.result.append(span);
  ui.message.textContent = 'No reaction — those two do not combine. Try another pair!';
  ui.message.className = 'fail';
  showDetailsDefault();
  setTimeout(() => ui.result.replaceChildren(), 800);
}

function showDetailsDefault() {
  ui.details.innerHTML = '<p class="hint-text">Click or drag elements into the two slots above. Combine two elements to discover a new character — with pinyin, meaning, and its build recipe.</p>';
}

function showHint() {
  if (state.merging) return;
  const candidates = RECIPES.filter((r) =>
    !state.discovered.has(r.result) && state.discovered.has(r.a) && state.discovered.has(r.b));
  if (candidates.length === 0) {
    ui.message.textContent = 'No hints right now — discover more elements first!';
    ui.message.className = '';
    return;
  }
  const recipe = candidates[Math.floor(Math.random() * candidates.length)];
  ui.message.textContent = `Hint: try combining ${recipe.a} + ${recipe.b} …`;
  ui.message.className = '';
  for (const char of [recipe.a, recipe.b]) {
    const btn = document.querySelector(`.element[data-char="${char}"]`);
    if (btn) {
      btn.classList.add('hint');
      setTimeout(() => btn.classList.remove('hint'), 2600);
    }
  }
}

function resetProgress() {
  if (!window.confirm('Reset all progress and hide every discovered element again?')) return;
  state.discovered = new Set(BASE_CHARS);
  state.slots = [null, null];
  saveProgress();
  ui.result.replaceChildren();
  ui.message.textContent = '';
  ui.message.className = '';
  showDetailsDefault();
  renderAll();
}

function init() {
  loadProgress();
  ui.slots.forEach((slotEl, i) => {
    slotEl.addEventListener('click', () => {
      if (state.merging || !state.slots[i]) return;
      state.slots[i] = null;
      renderSlots();
    });
    slotEl.addEventListener('dragover', (event) => event.preventDefault());
    slotEl.addEventListener('drop', (event) => {
      event.preventDefault();
      if (state.merging) return;
      const char = event.dataTransfer.getData('text/plain');
      if (!ELEMENTS[char]) return;
      state.slots[i] = char;
      renderSlots();
      maybeMerge();
    });
  });
  document.getElementById('hint-button').addEventListener('click', showHint);
  document.getElementById('reset-button').addEventListener('click', resetProgress);
  ui.contentInfo.textContent = `${TOTAL} elements · ${RECIPES.length} recipes · Traditional Chinese (繁體)`;
  showDetailsDefault();
  renderAll();
}

init();
