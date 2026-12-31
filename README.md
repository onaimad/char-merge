# 字合 · Character Merge

A Little Alchemy–style browser game for learning **Traditional Chinese characters (繁體中文)**. Combine radicals and components to discover new characters — 木 + 子 = 李, 日 + 寺 = 時, 言 + 兌 = 說.

Content: **162 elements** (51 base elements, 111 discoverable characters) and **112 merge recipes**.

## Play

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## How to play

- **Drag** an element (or click it) into one of the two slots on the merge board.
- When both slots are filled, the game tries to combine them.
- Successful combos unlock a new character with pinyin, meaning, and its build recipe; failed combos just fizzle.
- **Hint** suggests a combinable pair; **Reset progress** starts over. Progress is saved in `localStorage`.
- Characters marked **繁** have a different Simplified form, shown on their detail card.

## Progression

- You start with **8 starter elements**: 一 人 口 木 日 十 子 女. Locked elements stay hidden — a single note shows the next mission reward instead of a wall of greyed-out cards.
- Progress is divided into **missions of 20 new character discoveries** (6 missions in total, the last one shorter).
- Characters are organized into **frequency bands** based on learner usefulness (HSK-style): early missions focus on common characters like 你, 是, 的, 在, 有, 和; later missions cover more specialized vocabulary.
- **Mostly strict, partly free**: characters from later frequency bands stay locked (a 🔒 message explains when they unlock), but within unlocked bands you can merge freely.
- Completing missions 1–4 unlocks **new base elements as mission rewards**.
- Discover all 111 characters to finish all 6 missions.
- A simulation test guarantees every mission threshold is reachable without dead-ends.

## Content notes

- Every character is Traditional Chinese. 20 elements carry a simplified reference (時/时, 話/话, 雞/鸡, 聞/闻, 說/说, 閉/闭, 鳥/鸟,馬/马, …).
- 水 doubles as the water radical 氵 in recipes (江, 清, 活, 池, …).
- Recipes follow standard character composition, e.g. 森 = 三木, 明 = 日 + 月, 他 = 亻 + 也.

## Project structure

- `index.html` — page structure
- `styles.css` — styling
- `data.js` — elements and recipes (edit here to add content)
- `game.js` — game logic
- `tests/validate.js` — data validation

## Adding content

1. Add an element to `ELEMENTS` in `data.js` with `pinyin`, `meaning`, and optionally `base: true`, `simp`, or `note`.
2. Add a recipe `{ a, b, result }`. Components must be starter elements or results of earlier recipes.
3. Run the validation test.

## Tests

```bash
node tests/validate.js
node --check game.js
```
