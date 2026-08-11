# 吉他指板音记忆练习工具 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个零依赖、双击即用的吉他指板音记忆练习网页,含"找位置 / 猜音 / 对照表"三种模式、过滤器、发音,架构预留扩展接口。

**Architecture:** 纯前端。音乐逻辑抽成 `music.js`(纯函数,浏览器 script 标签与 Node require 双兼容,可单测);`index.html` 内含状态对象、指板渲染器、模式注册表(扩展核心)、WebAudio 音频模块。无构建、无框架。

**Tech Stack:** 原生 HTML/CSS/JS,WebAudio API,Node(仅跑逻辑单测),localStorage。

**设计文档:** `docs/superpowers/specs/2026-08-11-guitar-fretboard-trainer-design.md`

**文件结构:**
- Create: `music.js` — 音乐逻辑层(纯函数)
- Create: `tests/music.test.js` — Node 断言测试
- Create: `index.html` — 全部 UI(样式、渲染器、模式、音频、状态)

**约定:**
- 弦编号 `stringNo`:1 = 高 E(最细),6 = 低 E(最粗)
- 指板显示:1 弦在上,6 弦在下(抱琴俯视视角)
- 音名统一升号体系:C C# D D# E F F# G G# A A# B
- 每个 Task 完成后 commit

---

### Task 1: music.js — 音高与频率计算

**Files:**
- Create: `music.js`
- Test: `tests/music.test.js`

- [ ] **Step 1: 写失败测试**

创建 `tests/music.test.js`:

```js
const assert = require('assert');
const Music = require('../music.js');

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

test('pitchName: 空弦音', () => {
  assert.strictEqual(Music.pitchName(6, 0), 'E');
  assert.strictEqual(Music.pitchName(5, 0), 'A');
  assert.strictEqual(Music.pitchName(4, 0), 'D');
  assert.strictEqual(Music.pitchName(3, 0), 'G');
  assert.strictEqual(Music.pitchName(2, 0), 'B');
  assert.strictEqual(Music.pitchName(1, 0), 'E');
});

test('pitchName: 按品后的音', () => {
  assert.strictEqual(Music.pitchName(6, 1), 'F');
  assert.strictEqual(Music.pitchName(3, 1), 'G#');
  assert.strictEqual(Music.pitchName(2, 1), 'C');
  assert.strictEqual(Music.pitchName(1, 12), 'E');
  assert.strictEqual(Music.pitchName(6, 12), 'E');
});

test('midiNote', () => {
  assert.strictEqual(Music.midiNote(6, 0), 40);
  assert.strictEqual(Music.midiNote(1, 0), 64);
  assert.strictEqual(Music.midiNote(5, 2), 47);
});

test('frequency', () => {
  assert.ok(Math.abs(Music.frequency(5, 0) - 110) < 0.01);
  assert.ok(Math.abs(Music.frequency(5, 12) - 220) < 0.01);
  assert.ok(Math.abs(Music.frequency(1, 0) - 329.63) < 0.01);
});

console.log(`\n${passed} tests passed`);
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node tests/music.test.js`
Expected: FAIL,`Cannot find module '../music.js'`

- [ ] **Step 3: 实现**

创建 `music.js`:

```js
const Music = (() => {
  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  // stringNo: 1 = 高E(最细), 6 = 低E(最粗)
  const STRING_OPEN_NOTE = [null, 'E', 'B', 'G', 'D', 'A', 'E'];
  const STRING_OPEN_MIDI = [null, 64, 59, 55, 50, 45, 40];

  function noteIndex(name) { return NOTE_NAMES.indexOf(name); }

  function pitchName(stringNo, fret) {
    return NOTE_NAMES[(noteIndex(STRING_OPEN_NOTE[stringNo]) + fret) % 12];
  }

  function midiNote(stringNo, fret) {
    return STRING_OPEN_MIDI[stringNo] + fret;
  }

  function frequency(stringNo, fret) {
    return 440 * Math.pow(2, (midiNote(stringNo, fret) - 69) / 12);
  }

  return { NOTE_NAMES, STRING_OPEN_NOTE, noteIndex, pitchName, midiNote, frequency };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Music;
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node tests/music.test.js`
Expected: 输出 4 个 `ok`,`4 tests passed`

- [ ] **Step 5: Commit**

```bash
git add music.js tests/music.test.js
git commit -m "feat: pitch/frequency math for standard tuning"
```

---

### Task 2: music.js — 调与简谱级数映射

**Files:**
- Modify: `music.js`
- Test: `tests/music.test.js`

- [ ] **Step 1: 追加失败测试**

在 `tests/music.test.js` 的 `console.log` 行之前追加:

```js
test('KEYS: 12 个大调', () => {
  assert.strictEqual(Music.KEYS.length, 12);
  assert.ok(Music.KEYS.includes('F#'));
});

test('degreeLabel: C 大调自然音', () => {
  assert.strictEqual(Music.degreeLabel('C', 'C'), '1');
  assert.strictEqual(Music.degreeLabel('D', 'C'), '2');
  assert.strictEqual(Music.degreeLabel('E', 'C'), '3');
  assert.strictEqual(Music.degreeLabel('F', 'C'), '4');
  assert.strictEqual(Music.degreeLabel('G', 'C'), '5');
  assert.strictEqual(Music.degreeLabel('A', 'C'), '6');
  assert.strictEqual(Music.degreeLabel('B', 'C'), '7');
});

test('degreeLabel: 调外音用变化级', () => {
  assert.strictEqual(Music.degreeLabel('F#', 'C'), '#4');
  assert.strictEqual(Music.degreeLabel('C#', 'C'), '#1');
});

test('degreeLabel: 其他调', () => {
  assert.strictEqual(Music.degreeLabel('G', 'G'), '1');
  assert.strictEqual(Music.degreeLabel('C', 'G'), '4');
  assert.strictEqual(Music.degreeLabel('A', 'D'), '5');
  assert.strictEqual(Music.degreeLabel('F', 'F'), '1');
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node tests/music.test.js`
Expected: FAIL,`Music.KEYS` undefined / `degreeLabel is not a function`

- [ ] **Step 3: 实现**

在 `music.js` 中,IIFE 内 `STRING_OPEN_MIDI` 之后加:

```js
  const NATURAL_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const KEYS = NOTE_NAMES.slice();
  const DEGREE_LABELS = ['1', '#1', '2', '#2', '3', '4', '#4', '5', '#5', '6', '#6', '7'];
```

`frequency` 之后加:

```js
  function degreeLabel(noteName, key) {
    const diff = (noteIndex(noteName) - noteIndex(key) + 120) % 12;
    return DEGREE_LABELS[diff];
  }
```

return 语句改为:

```js
  return { NOTE_NAMES, NATURAL_NOTES, KEYS, STRING_OPEN_NOTE, noteIndex, pitchName, midiNote, frequency, degreeLabel };
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node tests/music.test.js`
Expected: `8 tests passed`

- [ ] **Step 5: Commit**

```bash
git add music.js tests/music.test.js
git commit -m "feat: key to scale-degree mapping"
```

---

### Task 3: music.js — 候选集与出题器

**Files:**
- Modify: `music.js`
- Test: `tests/music.test.js`

- [ ] **Step 1: 追加失败测试**

在 `tests/music.test.js` 的 `console.log` 行之前追加:

```js
test('candidatePositions: 自然音过滤', () => {
  const cands = Music.candidatePositions({ pool: 'natural', strings: [6], fretMin: 0, fretMax: 12 });
  assert.strictEqual(cands.length, 8); // E F G A B C D E
  assert.ok(cands.every(c => Music.NATURAL_NOTES.includes(c.note)));
  assert.deepStrictEqual(cands[0], { string: 6, fret: 0, note: 'E' });
});

test('candidatePositions: 空集(3弦1品=G#, 自然音池)', () => {
  const cands = Music.candidatePositions({ pool: 'natural', strings: [3], fretMin: 1, fretMax: 1 });
  assert.strictEqual(cands.length, 0);
});

test('candidatePositions: 十二音池不去重', () => {
  const cands = Music.candidatePositions({ pool: 'all', strings: [3], fretMin: 1, fretMax: 1 });
  assert.deepStrictEqual(cands, [{ string: 3, fret: 1, note: 'G#' }]);
});

test('generateGuessNote: 结果落在过滤范围内', () => {
  const filters = { pool: 'natural', strings: [2, 3], fretMin: 3, fretMax: 7 };
  for (let i = 0; i < 50; i++) {
    const q = Music.generateGuessNote(filters);
    assert.ok(filters.strings.includes(q.string));
    assert.ok(q.fret >= 3 && q.fret <= 7);
    assert.ok(Music.NATURAL_NOTES.includes(q.note));
  }
});

test('generateGuessNote: 空集返回 null', () => {
  assert.strictEqual(Music.generateGuessNote({ pool: 'natural', strings: [3], fretMin: 1, fretMax: 1 }), null);
});

test('generateFindNote: 结构不变量', () => {
  const filters = { pool: 'natural', strings: [1, 2, 3, 4, 5, 6], fretMin: 0, fretMax: 12 };
  for (let i = 0; i < 50; i++) {
    const q = Music.generateFindNote(filters);
    assert.ok(q.targets.length >= 1);
    assert.ok(q.targets.every(p => p.note === q.note));
    assert.ok(q.targets.every(p => q.targetStrings.includes(p.string)));
    // 目标弦去重且非空
    assert.strictEqual(new Set(q.targetStrings).size, q.targetStrings.length);
    // allPositions = 过滤范围内该音的全部位置
    const expectedAll = Music.candidatePositions(filters).filter(c => c.note === q.note);
    assert.strictEqual(q.allPositions.length, expectedAll.length);
    // targets ⊆ allPositions
    assert.ok(q.targets.length <= q.allPositions.length);
  }
});

test('generateFindNote: 空集返回 null', () => {
  assert.strictEqual(Music.generateFindNote({ pool: 'natural', strings: [3], fretMin: 1, fretMax: 1 }), null);
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node tests/music.test.js`
Expected: FAIL,`Music.candidatePositions is not a function`

- [ ] **Step 3: 实现**

在 `music.js` 中,`degreeLabel` 之后加:

```js
  function candidatePositions(filters) {
    const pool = filters.pool === 'all' ? NOTE_NAMES : NATURAL_NOTES;
    const out = [];
    for (const s of filters.strings) {
      for (let f = filters.fretMin; f <= filters.fretMax; f++) {
        const note = pitchName(s, f);
        if (pool.includes(note)) out.push({ string: s, fret: f, note });
      }
    }
    return out;
  }

  function generateGuessNote(filters, rng = Math.random) {
    const cands = candidatePositions(filters);
    if (cands.length === 0) return null;
    return cands[Math.floor(rng() * cands.length)];
  }

  function generateFindNote(filters, rng = Math.random) {
    const cands = candidatePositions(filters);
    if (cands.length === 0) return null;
    const notes = [...new Set(cands.map(c => c.note))];
    const note = notes[Math.floor(rng() * notes.length)];
    const allPositions = cands.filter(c => c.note === note);
    const stringsWithNote = [...new Set(allPositions.map(p => p.string))];
    const count = 1 + Math.floor(rng() * stringsWithNote.length);
    const shuffled = stringsWithNote.slice().sort(() => rng() - 0.5);
    const targetStrings = shuffled.slice(0, count).sort((a, b) => b - a);
    const targets = allPositions.filter(p => targetStrings.includes(p.string));
    return { note, targetStrings, targets, allPositions };
  }
```

return 语句改为:

```js
  return { NOTE_NAMES, NATURAL_NOTES, KEYS, STRING_OPEN_NOTE, noteIndex, pitchName, midiNote, frequency, degreeLabel, candidatePositions, generateGuessNote, generateFindNote };
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node tests/music.test.js`
Expected: `15 tests passed`

- [ ] **Step 5: Commit**

```bash
git add music.js tests/music.test.js
git commit -m "feat: candidate positions and question generators"
```

---

### Task 4: index.html — 布局、控制栏、指板渲染器、对照表模式

**Files:**
- Create: `index.html`

- [ ] **Step 1: 创建完整文件**

创建 `index.html`:

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>吉他指板练习</title>
<style>
  :root {
    --bg: #16161e; --panel: #22222e; --cell: #7a5230; --cell-border: #5d3d22;
    --text: #e8e8ee; --muted: #9a9ab0; --accent: #4f9cf9;
    --green: #3fbf6f; --red: #e5534b; --gold: #e8c568;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font-family: -apple-system, "PingFang SC", sans-serif; }
  #controls { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; padding: 10px 16px; background: var(--panel); }
  .group { display: flex; gap: 6px; align-items: center; }
  .group > label { font-size: 12px; color: var(--muted); }
  .tab { padding: 6px 14px; border-radius: 6px; border: 1px solid transparent; background: transparent; color: var(--text); cursor: pointer; font-size: 14px; }
  .tab.active { background: var(--accent); color: #fff; }
  select, input[type=number] { background: #16161e; color: var(--text); border: 1px solid #3a3a4a; border-radius: 4px; padding: 4px 6px; font-size: 13px; }
  input[type=number] { width: 52px; }
  .str-check { font-size: 12px; color: var(--muted); display: flex; gap: 2px; align-items: center; }
  #question { padding: 18px 16px 6px; font-size: 22px; text-align: center; min-height: 40px; }
  #question .hint { font-size: 13px; color: var(--muted); margin-top: 6px; }
  #board-wrap { overflow-x: auto; padding: 8px 16px 16px; }
  .fb-row { display: flex; align-items: center; height: 40px; }
  .fb-label { width: 30px; font-size: 12px; color: var(--muted); text-align: right; padding-right: 6px; flex: none; }
  .fb-cell { width: 56px; height: 34px; margin: 1px; background: var(--cell); border: 1px solid var(--cell-border); border-radius: 4px; display: flex; align-items: center; justify-content: center; font-size: 15px; cursor: pointer; user-select: none; flex: none; }
  .fb-cell.open { background: #3a3a4a; }
  .fb-cell.hl { outline: 3px solid var(--gold); }
  .fb-cell.correct { background: var(--green); color: #fff; }
  .fb-cell.wrong { background: var(--red); color: #fff; }
  .fb-cell.reveal { outline: 2px dashed var(--gold); }
  .fb-fretnums { display: flex; margin-left: 30px; }
  .fb-fretnums span { width: 58px; text-align: center; font-size: 11px; color: var(--muted); flex: none; }
  #answers { display: flex; gap: 8px; justify-content: center; padding: 12px; flex-wrap: wrap; }
  .ans-btn { padding: 10px 18px; font-size: 18px; border-radius: 8px; border: 1px solid #3a3a4a; background: var(--panel); color: var(--text); cursor: pointer; }
  .ans-btn:hover { border-color: var(--accent); }
  #message { text-align: center; min-height: 24px; font-size: 16px; padding-bottom: 14px; }
  #message.ok { color: var(--green); }
  #message.bad { color: var(--red); }
</style>
</head>
<body>
  <div id="controls"></div>
  <div id="question"></div>
  <div id="board-wrap"><div id="fretboard"></div></div>
  <div id="answers"></div>
  <div id="message"></div>
  <script src="music.js"></script>
  <script>
  const state = {
    mode: 'reference',
    display: 'note', // 'note' | 'degree'
    key: 'C',
    fretCount: 12,
    filters: { pool: 'natural', strings: [1, 2, 3, 4, 5, 6], fretMin: 0, fretMax: 12 },
    question: null,
  };

  // 模式注册表: id -> { name, start(), questionHTML(), label(s,f), cellClass(s,f), onCellClick(s,f), answerPad(container) }
  // 新增练习模式 = 在这里注册一个新对象,主框架不用改
  const modes = {};

  function currentMode() { return modes[state.mode]; }

  function cellLabel(s, f) {
    const note = Music.pitchName(s, f);
    return state.display === 'note' ? note : Music.degreeLabel(note, state.key);
  }

  function setMessage(text, cls) {
    const el = document.getElementById('message');
    el.textContent = text;
    el.className = cls || '';
  }

  function emptyFilterHTML() {
    return '当前过滤条件下没有可出的音,请放宽过滤<div class="hint">调整音池 / 选弦 / 品位范围</div>';
  }

  function selectGroup(labelText, options, current, onChange) {
    const g = document.createElement('div'); g.className = 'group';
    const lab = document.createElement('label'); lab.textContent = labelText;
    g.appendChild(lab);
    const sel = document.createElement('select');
    for (const [v, t] of options) {
      const o = document.createElement('option');
      o.value = v; o.textContent = t;
      if (String(v) === String(current)) o.selected = true;
      sel.appendChild(o);
    }
    sel.onchange = () => onChange(sel.value);
    g.appendChild(sel);
    return g;
  }

  function renderControls() {
    const c = document.getElementById('controls');
    c.innerHTML = '';
    const tabs = document.createElement('div'); tabs.className = 'group';
    for (const [id, m] of Object.entries(modes)) {
      const b = document.createElement('button');
      b.className = 'tab' + (state.mode === id ? ' active' : '');
      b.textContent = m.name;
      b.onclick = () => { state.mode = id; modes[id].start(); render(); };
      tabs.appendChild(b);
    }
    c.appendChild(tabs);
    c.appendChild(selectGroup('显示', [['note', '音名'], ['degree', '简谱']], state.display, v => { state.display = v; render(); }));
    c.appendChild(selectGroup('调', Music.KEYS.map(k => [k, k + ' 大调']), state.key, v => { state.key = v; render(); }));
    c.appendChild(selectGroup('品数', [[12, '12'], [15, '15'], [22, '22']], state.fretCount, v => {
      state.fretCount = Number(v);
      state.filters.fretMin = Math.min(state.filters.fretMin, state.fretCount);
      state.filters.fretMax = Math.min(state.filters.fretMax, state.fretCount);
      currentMode().start(); render();
    }));
    c.appendChild(selectGroup('音池', [['natural', '自然音'], ['all', '十二音']], state.filters.pool, v => {
      state.filters.pool = v; currentMode().start(); render();
    }));
    const sg = document.createElement('div'); sg.className = 'group';
    const slab = document.createElement('label'); slab.textContent = '弦';
    sg.appendChild(slab);
    for (let s = 6; s >= 1; s--) {
      const lab = document.createElement('label'); lab.className = 'str-check';
      const cb = document.createElement('input'); cb.type = 'checkbox';
      cb.checked = state.filters.strings.includes(s);
      cb.onchange = () => {
        if (cb.checked) state.filters.strings.push(s);
        else if (state.filters.strings.length > 1) state.filters.strings = state.filters.strings.filter(x => x !== s);
        else { cb.checked = true; return; } // 至少保留 1 根
        currentMode().start(); render();
      };
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(s + '弦'));
      sg.appendChild(lab);
    }
    c.appendChild(sg);
    const fg = document.createElement('div'); fg.className = 'group';
    const flab = document.createElement('label'); flab.textContent = '品位';
    fg.appendChild(flab);
    const minI = document.createElement('input');
    minI.type = 'number'; minI.min = 0; minI.max = state.fretCount; minI.value = state.filters.fretMin;
    const maxI = document.createElement('input');
    maxI.type = 'number'; maxI.min = 0; maxI.max = state.fretCount; maxI.value = state.filters.fretMax;
    minI.onchange = maxI.onchange = () => {
      let a = Math.max(0, Math.min(state.fretCount, Number(minI.value) || 0));
      let b = Math.max(0, Math.min(state.fretCount, Number(maxI.value) || 0));
      state.filters.fretMin = Math.min(a, b);
      state.filters.fretMax = Math.max(a, b);
      currentMode().start(); render();
    };
    fg.appendChild(minI);
    fg.appendChild(document.createTextNode('–'));
    fg.appendChild(maxI);
    c.appendChild(fg);
  }

  function renderFretboard() {
    const fb = document.getElementById('fretboard');
    fb.innerHTML = '';
    const m = currentMode();
    for (let s = 1; s <= 6; s++) {
      const row = document.createElement('div'); row.className = 'fb-row';
      const lab = document.createElement('div'); lab.className = 'fb-label';
      lab.textContent = s + '弦';
      row.appendChild(lab);
      for (let f = 0; f <= state.fretCount; f++) {
        const cell = document.createElement('div');
        cell.className = 'fb-cell' + (f === 0 ? ' open' : '') + (m.cellClass ? ' ' + (m.cellClass(s, f) || '') : '');
        cell.textContent = (m.label && m.label(s, f)) || '';
        cell.onclick = () => { if (m.onCellClick) m.onCellClick(s, f); render(); };
        row.appendChild(cell);
      }
      fb.appendChild(row);
    }
    const nums = document.createElement('div'); nums.className = 'fb-fretnums';
    for (let f = 0; f <= state.fretCount; f++) {
      const sp = document.createElement('span');
      sp.textContent = f === 0 ? '' : f;
      nums.appendChild(sp);
    }
    fb.appendChild(nums);
  }

  function render() {
    renderControls();
    const m = currentMode();
    document.getElementById('question').innerHTML = (m.questionHTML && m.questionHTML()) || '';
    renderFretboard();
    const ans = document.getElementById('answers');
    ans.innerHTML = '';
    if (m.answerPad) m.answerPad(ans);
  }

  // ---------- 模式: 对照表 ----------
  modes.reference = {
    name: '对照表',
    start() { setMessage('', ''); },
    questionHTML() {
      return '<span class="hint">自由探索 · 全指板音名一览(发音功能在下一任务接入)</span>';
    },
    label(s, f) { return cellLabel(s, f); },
    cellClass() { return ''; },
    onCellClick() {},
  };

  // ---------- 启动 ----------
  modes.reference.start();
  render();
  </script>
</body>
</html>
```

- [ ] **Step 2: 浏览器手动验证**

Run: `open index.html`

检查:
- 指板 6 行 13 列(0–12 品),1 弦在上,0 品格子颜色不同
- 对照表模式下每格显示音名;1 弦 0 品 = E,3 弦 1 品 = G#,6 弦 12 品 = E
- "显示"切到简谱:6 弦 0 品显示 3(C 大调里 E 是 3 级);"调"切到 G,6 弦 0 品显示 6
- "品数"切到 22,格子变多;品位范围输入自动夹在新范围内
- 选弦:取消勾选到只剩 1 根时,最后一根无法取消

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: fretboard UI shell with reference mode"
```

---

### Task 5: index.html — WebAudio 发音

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 加音频模块**

在 `index.html` 的 `// ---------- 模式: 对照表 ----------` 注释之前插入:

```js
  // ---------- 音频 ----------
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }
  function playNote(s, f) {
    ensureAudio();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = Music.frequency(s, f);
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 1.2);
  }
```

- [ ] **Step 2: 对照表接入发音**

把 reference 模式改为(替换整个 `modes.reference = {...}` 块):

```js
  modes.reference = {
    name: '对照表',
    start() { setMessage('', ''); },
    questionHTML() {
      return '<span class="hint">点击任意格子听音 · 全指板音名一览</span>';
    },
    label(s, f) { return cellLabel(s, f); },
    cellClass() { return ''; },
    onCellClick(s, f) { playNote(s, f); },
  };
```

- [ ] **Step 3: 浏览器手动验证**

Run: `open index.html`(或刷新)

检查:
- 对照表模式点任意格子,听到对应音高;6 弦 0 品明显比 1 弦 0 品低
- 同一格连点,声音正常重叠
- 页面首次点击前无报错(Console 干净)

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: WebAudio plucked-note playback"
```

---

### Task 6: index.html — 猜音模式

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 注册猜音模式**

在 `index.html` 的 `// ---------- 启动 ----------` 注释之前插入:

```js
  // ---------- 模式: 猜音 ----------
  modes.guess = {
    name: '猜音',
    start() {
      state.question = Music.generateGuessNote(state.filters);
      setMessage('', '');
      if (state.question) playNote(state.question.string, state.question.fret);
    },
    questionHTML() {
      if (!state.question) return emptyFilterHTML();
      return '这个音是?<div class="hint">点击高亮格可重听</div>';
    },
    label() { return ''; },
    cellClass(s, f) {
      const q = state.question;
      if (q && s === q.string && f === q.fret) return 'hl';
      return '';
    },
    onCellClick(s, f) {
      const q = state.question;
      if (q && s === q.string && f === q.fret) playNote(s, f);
    },
    answerPad(container) {
      if (!state.question) return;
      const notes = state.filters.pool === 'all' ? Music.NOTE_NAMES : Music.NATURAL_NOTES;
      for (const n of notes) {
        const b = document.createElement('button');
        b.className = 'ans-btn';
        b.textContent = n;
        b.onclick = () => { this.answer(n); render(); };
        container.appendChild(b);
      }
    },
    answer(n) {
      const q = state.question;
      if (!q) return;
      if (n === q.note) {
        setMessage('✓ 正确,是 ' + q.note, 'ok');
        playNote(q.string, q.fret);
        setTimeout(() => { this.start(); render(); }, 900);
      } else {
        setMessage('✗ 不对,正确答案是 ' + q.note, 'bad');
      }
    },
  };
```

- [ ] **Step 2: 浏览器手动验证**

Run: `open index.html`(或刷新)

检查:
- 顶部出现"猜音"tab,切入后:一格金色高亮 + 自动发音 + 下方 7 个音名按钮
- 点错:红字提示正确答案,题目不换;点对:绿字 + 发音,约 1 秒后自动下一题
- 音池切"十二音":按钮变 12 个
- 选弦只剩 3 弦、品位 1–1、音池自然音:显示"当前过滤条件下没有可出的音"(3 弦 1 品是 G#)
- 过滤改变后新题一定落在过滤范围内

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: guess-the-note mode"
```

---

### Task 7: index.html — 找位置模式

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 注册找位置模式**

在 `index.html` 的 `// ---------- 启动 ----------` 注释之前(猜音模式之后)插入:

```js
  // ---------- 模式: 找位置 ----------
  modes.find = {
    name: '找位置',
    start() {
      state.question = Music.generateFindNote(state.filters);
      this.found = [];
      this.done = false;
      this.lastWrong = null;
      setMessage('', '');
      if (state.question) playNote(state.question.targets[0].string, state.question.targets[0].fret);
    },
    questionHTML() {
      const q = state.question;
      if (!q) return emptyFilterHTML();
      const strs = q.targetStrings.map(s => s + '弦').join('、');
      const label = state.display === 'note' ? q.note : Music.degreeLabel(q.note, state.key);
      return `找出 ${strs} 上的 ${label}<div class="hint">共 ${q.targets.length} 处 · 点齐后展示该音在范围内的全部位置</div>`;
    },
    isFound(s, f) {
      return this.found.some(p => p.string === s && p.fret === f);
    },
    label(s, f) {
      const q = state.question;
      if (!q) return '';
      if (this.isFound(s, f)) return cellLabel(s, f);
      if (this.done && q.allPositions.some(p => p.string === s && p.fret === f)) return cellLabel(s, f);
      return '';
    },
    cellClass(s, f) {
      const q = state.question;
      if (!q) return '';
      if (this.isFound(s, f)) return 'correct';
      if (this.done && q.allPositions.some(p => p.string === s && p.fret === f)) return 'reveal';
      if (this.lastWrong && this.lastWrong.string === s && this.lastWrong.fret === f) return 'wrong';
      return '';
    },
    onCellClick(s, f) {
      const q = state.question;
      if (!q || this.done) return;
      const isTarget = q.targets.some(p => p.string === s && p.fret === f);
      if (isTarget && !this.isFound(s, f)) {
        this.found.push({ string: s, fret: f });
        playNote(s, f);
        if (this.found.length === q.targets.length) {
          this.done = true;
          setMessage(`✓ 全部找齐!${q.note} 在当前范围内共 ${q.allPositions.length} 处`, 'ok');
          setTimeout(() => { this.start(); render(); }, 2200);
        } else {
          setMessage(`✓ 对了,还有 ${q.targets.length - this.found.length} 处`, 'ok');
        }
      } else if (!isTarget) {
        setMessage('✗ 这不是 ' + q.note, 'bad');
        this.lastWrong = { string: s, fret: f };
        setTimeout(() => { this.lastWrong = null; render(); }, 500);
      }
    },
  };
```

- [ ] **Step 2: 调整启动逻辑**

把文件末尾的启动代码:

```js
  // ---------- 启动 ----------
  modes.reference.start();
  render();
```

改为:

```js
  // ---------- 启动 ----------
  currentMode().start();
  render();
```

- [ ] **Step 3: 浏览器手动验证**

Run: `open index.html`(或刷新)

检查:
- "找位置"tab:题目形如"找出 6弦 上的 G"(也可能多根弦),提示总数;自动发音
- 点对:格变绿并显示音名,提示剩余处数;点错:格变红 0.5 秒,红字提示
- 点齐后:该音在当前过滤范围内的其他位置以虚线框亮出并标音名,约 2 秒后自动下一题
- 显示切到"简谱":题目用级数出(如"找出 4弦 上的 2"),答对后格子也显示级数
- 过滤只剩 3 弦、品位 1–1、音池自然音:显示无音可出提示

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: find-the-note mode with multi-string targets"
```

---

### Task 8: localStorage 持久化 + 整体走查

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 加持久化**

在 `index.html` 的 `// ---------- 音频 ----------` 注释之前插入:

```js
  // ---------- 设置持久化 ----------
  const SETTINGS_KEY = 'guitar-trainer-settings';
  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      mode: state.mode, display: state.display, key: state.key,
      fretCount: state.fretCount, filters: state.filters,
    }));
  }
  function loadSettings() {
    try {
      const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));
      if (!s) return;
      if (modes[s.mode]) state.mode = s.mode;
      if (['note', 'degree'].includes(s.display)) state.display = s.display;
      if (Music.KEYS.includes(s.key)) state.key = s.key;
      if ([12, 15, 22].includes(s.fretCount)) state.fretCount = s.fretCount;
      if (s.filters && Array.isArray(s.filters.strings) && s.filters.strings.length > 0) {
        state.filters = s.filters;
      }
    } catch (e) { /* 损坏的存档直接忽略,用默认值 */ }
  }
```

- [ ] **Step 2: 接线 saveSettings**

在 `renderControls` 里,给每个设置变更回调加 `saveSettings()` 调用。逐个替换:

显示切换回调改为:
```js
    c.appendChild(selectGroup('显示', [['note', '音名'], ['degree', '简谱']], state.display, v => { state.display = v; saveSettings(); render(); }));
```

调切换回调改为:
```js
    c.appendChild(selectGroup('调', Music.KEYS.map(k => [k, k + ' 大调']), state.key, v => { state.key = v; saveSettings(); render(); }));
```

品数回调改为:
```js
    c.appendChild(selectGroup('品数', [[12, '12'], [15, '15'], [22, '22']], state.fretCount, v => {
      state.fretCount = Number(v);
      state.filters.fretMin = Math.min(state.filters.fretMin, state.fretCount);
      state.filters.fretMax = Math.min(state.filters.fretMax, state.fretCount);
      saveSettings(); currentMode().start(); render();
    }));
```

音池回调改为:
```js
    c.appendChild(selectGroup('音池', [['natural', '自然音'], ['all', '十二音']], state.filters.pool, v => {
      state.filters.pool = v; saveSettings(); currentMode().start(); render();
    }));
```

选弦 `cb.onchange` 改为:
```js
      cb.onchange = () => {
        if (cb.checked) state.filters.strings.push(s);
        else if (state.filters.strings.length > 1) state.filters.strings = state.filters.strings.filter(x => x !== s);
        else { cb.checked = true; return; } // 至少保留 1 根
        saveSettings(); currentMode().start(); render();
      };
```

品位范围 `minI.onchange = maxI.onchange` 改为:
```js
    minI.onchange = maxI.onchange = () => {
      let a = Math.max(0, Math.min(state.fretCount, Number(minI.value) || 0));
      let b = Math.max(0, Math.min(state.fretCount, Number(maxI.value) || 0));
      state.filters.fretMin = Math.min(a, b);
      state.filters.fretMax = Math.max(a, b);
      saveSettings(); currentMode().start(); render();
    };
```

模式 tab 的 `b.onclick` 改为:
```js
      b.onclick = () => { state.mode = id; saveSettings(); modes[id].start(); render(); };
```

- [ ] **Step 3: 启动时加载**

把启动代码:

```js
  // ---------- 启动 ----------
  currentMode().start();
  render();
```

改为:

```js
  // ---------- 启动 ----------
  loadSettings();
  currentMode().start();
  render();
```

- [ ] **Step 4: 跑一遍全部逻辑测试**

Run: `node tests/music.test.js`
Expected: `15 tests passed`

- [ ] **Step 5: 整体手动走查**

Run: `open index.html`

检查:
- 改几个设置(模式、调、显示、过滤),刷新页面,设置全部恢复
- 三个模式各完整玩一轮:对照表点击发音;猜音答对答错;找位置单弦题与多弦题各遇到一次(多刷几题),点齐后全位置展示
- 音池十二音 + 全弦全品,两种模式出的题覆盖变化音
- 浏览器 Console 无任何报错

- [ ] **Step 6: Commit**

```bash
git add index.html
git commit -m "feat: persist settings in localStorage"
```

---

## 完成标准

- `node tests/music.test.js` → 15 tests passed
- 双击 `index.html` 三个模式全部可用,过滤器/调/显示/品数生效并持久化
- Console 无报错
