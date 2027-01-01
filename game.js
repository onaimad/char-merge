const STORAGE_KEY = 'zihe.discovered.v1';
const ELEMENT_CHARS = Object.keys(ELEMENTS);
const CRAFTED_CHARS = ELEMENT_CHARS.filter((c) => !ELEMENTS[c].base);
const TOTAL_CRAFTED = CRAFTED_CHARS.length;
const NUM_MISSIONS = Math.ceil(TOTAL_CRAFTED / MISSION_SIZE);

const MISSION_TARGETS = [];
for (let m = 1; ; m++) {
  const target = Math.min(m * MISSION_SIZE, TOTAL_CRAFTED);
  MISSION_TARGETS.push(target);
  if (target >= TOTAL_CRAFTED) break;
}

const state = {
  discovered: new Set(),
  slots: [null, null],
  merging: false,
};

const ui = {
  basePanel: document.getElementById('base-panel'),
  unlockNote: document.getElementById('unlock-note'),
  discoveredPanel: document.getElementById('discovered-panel'),
  missionBanner: document.getElementById('mission-banner'),
  slots: [document.getElementById('slot-0'), document.getElementById('slot-1')],
  result: document.getElementById('result-slot'),
  message: document.getElementById('message'),
  details: document.getElementById('details'),
  contentInfo: document.getElementById('content-info'),
};

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    for (const char of saved) {
      if (ELEMENTS[char] && !ELEMENTS[char].base) state.discovered.add(char);
    }
  } catch (err) {
    state.discovered = new Set();
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.discovered]));
  } catch (err) {
    return;
  }
}

function unlockedBases() {
  const set = new Set(STARTERS);
  for (const group of UNLOCK_GROUPS) {
    if (state.discovered.size >= group.mission * MISSION_SIZE) {
      for (const c of group.elements) set.add(c);
    }
  }
  return set;
}

function isComponentAvailable(char, unlocked) {
  return ELEMENTS[char].base ? unlocked.has(char) : state.discovered.has(char);
}

function currentMission() {
  return Math.min(Math.floor(state.discovered.size / MISSION_SIZE) + 1, NUM_MISSIONS);
}

function missionStatus() {
  const count = state.discovered.size;
  const completed = MISSION_TARGETS.filter((t) => count >= t).length;
  if (completed >= MISSION_TARGETS.length) return { allDone: true };
  const index = completed + 1;
  const prev = completed === 0 ? 0 : MISSION_TARGETS[completed - 1];
  const target = MISSION_TARGETS[completed];
  return { allDone: false, index, current: count - prev, size: target - prev };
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

function renderPanels() {
  const unlocked = unlockedBases();
  const availableBases = ELEMENT_CHARS.filter((c) => ELEMENTS[c].base && unlocked.has(c));
  ui.basePanel.replaceChildren(...availableBases.map(elementButton));
  const crafted = [...state.discovered].sort((a, b) =>
    MISSION_OF[a] - MISSION_OF[b] || ELEMENTS[a].pinyin.localeCompare(ELEMENTS[b].pinyin));
  ui.discoveredPanel.replaceChildren(...crafted.map(elementButton));
  const nextGroup = UNLOCK_GROUPS.find((g) => state.discovered.size < g.mission * MISSION_SIZE);
  if (nextGroup) {
    ui.unlockNote.textContent = `🔒 Complete Mission ${nextGroup.mission} to unlock ${nextGroup.elements.length} more elements`;
    ui.unlockNote.style.display = '';
  } else {
    ui.unlockNote.style.display = 'none';
  }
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

function renderMission() {
  const status = missionStatus();
  if (status.allDone) {
    ui.missionBanner.textContent = `All ${NUM_MISSIONS} missions complete — every character discovered! 你太厲害了!`;
    return;
  }
  const dots = MISSION_TARGETS.map((_, i) => {
    if (i + 1 < status.index) return '●';
    if (i + 1 === status.index) return '◉';
    return '○';
  }).join(' ');
  ui.missionBanner.innerHTML = `<strong>Mission ${status.index} of ${NUM_MISSIONS}</strong> · discover ${status.size} new characters (${status.current}/${status.size})<br><span class="mission-dots">${dots}</span>`;
}

function renderAll() {
  renderPanels();
  renderSlots();
  renderMission();
}

function addToSlots(char) {
  if (state.merging) return;
  if (ELEMENTS[char].base && !unlockedBases().has(char)) return;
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
  const resultMission = MISSION_OF[recipe.result];
  if (resultMission > currentMission()) {
    showLocked(recipe.result, resultMission);
    return;
  }
  const before = state.discovered.size;
  const isNew = !state.discovered.has(recipe.result);
  state.discovered.add(recipe.result);
  saveProgress();
  showResult(recipe.result, `${a} + ${b} = ${recipe.result}`, isNew);
  renderAll();
  announceProgress(before);
}

function announceProgress(before) {
  const after = state.discovered.size;
  for (const group of UNLOCK_GROUPS) {
    const threshold = group.mission * MISSION_SIZE;
    if (before < threshold && after >= threshold) {
      ui.message.textContent = `Mission ${group.mission} complete! Unlocked: ${group.elements.join(' ')}`;
      ui.message.className = 'success';
      return;
    }
  }
  if (before < TOTAL_CRAFTED && after >= TOTAL_CRAFTED) {
    ui.message.textContent = 'All missions complete — every character discovered! 你太厲害了!';
    ui.message.className = 'success';
  }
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
      <p class="note">Learner frequency band: Mission ${MISSION_OF[char]}</p>
      <p class="formula">${formula}</p>
    </div>`;
}

function showLocked(char, targetMission) {
  ui.result.replaceChildren();
  const span = document.createElement('span');
  span.className = 'char wrong shake';
  span.textContent = '🔒';
  ui.result.append(span);
  ui.message.textContent = `${char} comes in Mission ${targetMission} — focus on Mission ${currentMission()} characters for now!`;
  ui.message.className = 'fail';
  showDetailsDefault();
  setTimeout(() => ui.result.replaceChildren(), 1200);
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
  const unlocked = unlockedBases();
  const mission = currentMission();
  const candidates = RECIPES.filter((r) =>
    !state.discovered.has(r.result) && MISSION_OF[r.result] <= mission
    && isComponentAvailable(r.a, unlocked) && isComponentAvailable(r.b, unlocked));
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
  if (!window.confirm('Reset all progress and hide every discovered character again?')) return;
  state.discovered = new Set();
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
      if (ELEMENTS[char].base && !unlockedBases().has(char)) return;
      state.slots[i] = char;
      renderSlots();
      maybeMerge();
    });
  });
  document.getElementById('hint-button').addEventListener('click', showHint);
  document.getElementById('reset-button').addEventListener('click', resetProgress);
  ui.contentInfo.textContent = 'Traditional Chinese (繁體) · characters ordered by learner frequency';
  showDetailsDefault();
  renderAll();
}

init();
