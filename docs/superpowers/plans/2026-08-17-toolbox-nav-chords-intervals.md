# 工具化改造(两级导航 + 和弦字典 + 音程表)Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 网站升级为三分类工具箱(记忆练习/实战工具/乐理百科),落地和弦字典与音程表两个新模式。

**Architecture:** 模式注册表加 `group` 字段实现两级导航;`board:false` 能力位让模式可以不渲染指板;`questionEl(el)` 钩子让题面区可挂交互控件。和弦数据进 music.js(可测),音程卡文案留在 index.html。

**Tech Stack:** 原生 HTML/JS/CSS,Node assert 单测 + vm DOM 桩冒烟测试。

**设计文档:** `docs/superpowers/specs/2026-08-17-toolbox-nav-chords-intervals-design.md`

**文件结构:**
- Modify: `music.js` — 加 CHORD_TYPES + chordNotes
- Modify: `tests/music.test.js` — chordNotes 测试
- Modify: `index.html` — 导航、两个新模式、样式
- Modify: `/tmp/smoke-polish.js` — 新冒烟断言(提交时可拷入 tests/)

---

### Task 1: music.js 和弦数据与 chordNotes(TDD)

**Files:**
- Modify: `music.js`
- Test: `tests/music.test.js`

- [ ] **Step 1: 写失败测试**

在 `tests/music.test.js` 末尾(console.log 之前)加:

```js
test('CHORD_TYPES: 11 种类型,音程表合法', () => {
  assert.strictEqual(Music.CHORD_TYPES.length, 11);
  for (const t of Music.CHORD_TYPES) {
    assert.strictEqual(t.intervals[0], 0);
    assert.ok(t.intervals.every((v, i) => i === 0 || v > t.intervals[i - 1]), t.symbol + ' 音程应递增');
  }
});

test('chordNotes: 各类和弦构成音', () => {
  assert.deepStrictEqual(Music.chordNotes('C', ''), ['C', 'E', 'G']);
  assert.deepStrictEqual(Music.chordNotes('A', 'm'), ['A', 'C', 'E']);
  assert.deepStrictEqual(Music.chordNotes('G', '5'), ['G', 'D']);
  assert.deepStrictEqual(Music.chordNotes('A', 'm7'), ['A', 'C', 'E', 'G']);
  assert.deepStrictEqual(Music.chordNotes('C', 'maj7'), ['C', 'E', 'G', 'B']);
  assert.deepStrictEqual(Music.chordNotes('C', '7'), ['C', 'E', 'G', 'A#']);
  assert.deepStrictEqual(Music.chordNotes('B', 'dim'), ['B', 'D', 'F']);
  assert.deepStrictEqual(Music.chordNotes('D', 'sus4'), ['D', 'G', 'A']);
});

test('chordNotes: 非法输入返回 null', () => {
  assert.strictEqual(Music.chordNotes('H', ''), null);
  assert.strictEqual(Music.chordNotes('C', 'x9'), null);
});
```

Run: `node tests/music.test.js`
Expected: FAIL(Cannot read properties of undefined / Music.chordNotes is not a function)

- [ ] **Step 2: 实现**

在 `music.js` 的 `degreeLabel` 之后、IIFE 返回对象之前加:

```js
const CHORD_TYPES = [
  { symbol: '', name: '大三', intervals: [0, 4, 7] },
  { symbol: 'm', name: '小三', intervals: [0, 3, 7] },
  { symbol: '5', name: '五和弦', intervals: [0, 7] },
  { symbol: 'aug', name: '增三', intervals: [0, 4, 8] },
  { symbol: 'dim', name: '减三', intervals: [0, 3, 6] },
  { symbol: '7', name: '属七', intervals: [0, 4, 7, 10] },
  { symbol: 'maj7', name: '大七', intervals: [0, 4, 7, 11] },
  { symbol: 'm7', name: '小七', intervals: [0, 3, 7, 10] },
  { symbol: 'm7♭5', name: '半减七', intervals: [0, 3, 6, 10] },
  { symbol: 'sus2', name: '挂二', intervals: [0, 2, 7] },
  { symbol: 'sus4', name: '挂四', intervals: [0, 5, 7] },
];

function chordNotes(root, symbol) {
  const type = CHORD_TYPES.find(t => t.symbol === symbol);
  if (!type || !NOTE_NAMES.includes(root)) return null;
  const r = noteIndex(root);
  return type.intervals.map(i => NOTE_NAMES[(r + i) % 12]);
}
```

并把 `CHORD_TYPES, chordNotes` 加进返回对象(现有 `return { NOTE_NAMES, ... }` 那个对象)。

- [ ] **Step 3: 跑测试**

Run: `node tests/music.test.js`
Expected: 19 tests passed(16 旧 + 3 新;若数量不对看输出)

- [ ] **Step 4: Commit**

```bash
git add music.js tests/music.test.js
git commit -m "feat: chord types table and chordNotes in music.js"
```

---

### Task 2: 两级导航改造

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 模式归组 + 导航容器**

1. HTML 里 `<div id="brand">` 之后、`<div id="controls">` 之前加:

```html
  <div id="nav"></div>
```

2. 三个现有模式定义各加一行 group:
   - `modes.reference` 加 `group: 'tools',`
   - `modes.guess` 加 `group: 'quiz',`
   - `modes.find` 加 `group: 'quiz',`

3. 在 `const modes = {};` 之后加大类表:

```js
  const GROUPS = [
    { id: 'quiz', name: '记忆练习' },
    { id: 'tools', name: '实战工具' },
    { id: 'theory', name: '乐理百科' },
  ];
```

- [ ] **Step 2: renderNav 替换 renderControls 里的 tabs**

`renderControls()` 开头那段构建 tabs 的代码(从 `const tabs = ...` 到 `c.appendChild(tabs);`)整段删除,换成新函数:

```js
  function renderNav() {
    const nav = document.getElementById('nav');
    nav.innerHTML = '';
    const cur = currentMode();
    const g1 = document.createElement('div'); g1.className = 'nav-row';
    for (const g of GROUPS) {
      const b = document.createElement('button');
      b.className = 'tab' + (cur.group === g.id ? ' active' : '');
      b.textContent = g.name;
      b.onclick = () => {
        if (cur.group === g.id) return;
        const first = Object.values(modes).find(m => m.group === g.id);
        state.mode = Object.keys(modes).find(k => modes[k] === first);
        saveSettings(); currentMode().start(); render();
      };
      g1.appendChild(b);
    }
    const g2 = document.createElement('div'); g2.className = 'nav-row';
    for (const [id, m] of Object.entries(modes)) {
      if (m.group !== cur.group) continue;
      const b = document.createElement('button');
      b.className = 'subtab' + (state.mode === id ? ' active' : '');
      b.textContent = m.name;
      b.onclick = () => { if (state.mode === id) return; state.mode = id; saveSettings(); modes[id].start(); render(); };
      g2.appendChild(b);
    }
    nav.appendChild(g1);
    nav.appendChild(g2);
  }
```

`render()` 里 `renderControls();` 之前加 `renderNav();`。

- [ ] **Step 3: 样式**

`<style>` 里 `.tab.active` 规则之后加:

```css
  #nav { display: flex; flex-direction: column; gap: 8px; margin: 14px 22px 0; }
  .nav-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .subtab {
    padding: 5px 14px; border-radius: 999px; border: 1.5px solid var(--chip);
    background: #fff; color: var(--ink); cursor: pointer; font-size: 13px; font-weight: 600;
  }
  .subtab.active { background: var(--ink); border-color: var(--ink); color: #fff; }
```

- [ ] **Step 4: 验证 + Commit**

```bash
awk '/^  <script>$/,/^  <\/script>$/' index.html | sed '1d;$d' > /tmp/app.js && node --check /tmp/app.js
node /tmp/smoke-polish.js
```

预期:语法无错,冒烟全绿(模式切换路径经 renderNav,行为不变)。
`open index.html` 走查:两行导航,大类切换带子模式变化,刷新后模式记忆正常。

```bash
git add index.html
git commit -m "feat: two-level nav with quiz/tools/theory groups"
```

---

### Task 3: 和弦字典模式

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 框架加 questionEl 钩子 + root 格样式**

1. `render()` 中设置题面那行改为:

```js
    const qEl = document.getElementById('question');
    if (m.questionEl) m.questionEl(qEl);
    else qEl.innerHTML = (m.questionHTML && m.questionHTML()) || '';
```

2. CSS 加(放在 `.fb-cell.hl` 规则后):

```css
  .fb-cell.root { background: var(--ink); color: #fff; }
```

- [ ] **Step 2: 注册 chord 模式**

在 `modes.find` 定义之后加:

```js
  // ---------- 模式: 和弦字典 ----------
  modes.chord = {
    name: '和弦字典',
    group: 'tools',
    root: 'C',
    symbol: '',
    start() { setMessage('', ''); },
    questionEl(el) {
      el.innerHTML = '';
      el.appendChild(selectGroup('根音', Music.NOTE_NAMES.map(n => [n, n]), this.root, v => { this.root = v; render(); }));
      el.appendChild(selectGroup('类型', Music.CHORD_TYPES.map(t => [t.symbol, (this.root + t.symbol) + ' ' + t.name]), this.symbol, v => { this.symbol = v; render(); }));
      const formula = document.createElement('div');
      formula.className = 'hint';
      formula.textContent = this.chordName() + ' = ' + this.notes().join(' ');
      el.appendChild(formula);
    },
    chordName() { return this.root + this.symbol; },
    notes() { return Music.chordNotes(this.root, this.symbol); },
    label(s, f) {
      const note = Music.pitchName(s, f);
      return this.notes().includes(note) ? cellLabel(s, f) : '';
    },
    cellClass(s, f) {
      const note = Music.pitchName(s, f);
      if (!this.notes().includes(note)) return '';
      return note === this.root ? 'root' : 'hl';
    },
    onCellClick(s, f) { playNote(s, f); },
  };
```

- [ ] **Step 3: 验证 + Commit**

```bash
awk '/^  <script>$/,/^  <\/script>$/' index.html | sed '1d;$d' > /tmp/app.js && node --check /tmp/app.js
```

浏览器走查:实战工具 → 和弦字典;选 A + m7,构成音应为 A C E G,所有 A 黑底白字,其余构成音黄底;点格发音;切"显示"为简谱,格子文字应变级数。

```bash
git add index.html
git commit -m "feat: chord dictionary mode"
```

---

### Task 4: 音程表模式

**Files:**
- Modify: `index.html`

- [ ] **Step 1: board:false 能力 + playFreq**

1. `render()` 中 `renderFretboard();` 调用处改为:

```js
    const wrap = document.getElementById('board-wrap');
    if (m.board === false) {
      wrap.innerHTML = '';
      if (m.content) m.content(wrap);
    } else {
      renderFretboard();
    }
```

2. 音频区 `playNote` 前面加:

```js
  function playFreq(freq, delay) {
    if (!audioUnlocked) return;
    ensureAudio();
    const t = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 1.2);
  }
```

- [ ] **Step 2: 音程数据 + 模式注册**

在 `modes.chord` 之后加:

```js
  // ---------- 模式: 音程表 ----------
  const INTERVALS = [
    { semis: 0, name: '纯一度', sub: '同度', example: '1 → 1', feel: '完全重合' },
    { semis: 1, name: '小二度', sub: '半音', example: '1 → ♭2', feel: '尖锐紧张' },
    { semis: 2, name: '大二度', sub: '全音', example: '1 → 2', feel: '开阔一步' },
    { semis: 3, name: '小三度', sub: '', example: '1 → ♭3', feel: '忧郁底色' },
    { semis: 4, name: '大三度', sub: '', example: '1 → 3', feel: '明亮稳定' },
    { semis: 5, name: '纯四度', sub: '', example: '1 → 4', feel: '悬空开阔' },
    { semis: 6, name: '三全音', sub: '增四/减五', example: '1 → #4', feel: '最不和谐' },
    { semis: 7, name: '纯五度', sub: '', example: '1 → 5', feel: '空旷有力' },
    { semis: 8, name: '小六度', sub: '', example: '1 → ♭6', feel: '暗黑' },
    { semis: 9, name: '大六度', sub: '', example: '1 → 6', feel: '甜美' },
    { semis: 10, name: '小七度', sub: '', example: '1 → ♭7', feel: '蓝调味' },
    { semis: 11, name: '大七度', sub: '', example: '1 → 7', feel: '悬空欲解决' },
    { semis: 12, name: '纯八度', sub: '', example: '1 → 1̇', feel: '同音高八度' },
  ];
  const MIDI_C4_FREQ = 440 * Math.pow(2, (60 - 69) / 12); // 3弦5品的 C

  modes.interval = {
    name: '音程表',
    group: 'theory',
    board: false,
    start() { setMessage('', ''); },
    questionHTML() {
      return '音程速查<div class="hint">点击卡片:先根音 C,后音程上方音</div>';
    },
    content(el) {
      const grid = document.createElement('div');
      grid.className = 'iv-grid';
      for (const iv of INTERVALS) {
        const card = document.createElement('div');
        card.className = 'iv-card';
        card.innerHTML = `<div class="iv-name">${iv.name}</div><div class="iv-meta">${iv.semis} 半音 · ${iv.example}</div><div class="iv-feel">${iv.feel}</div>`;
        card.onclick = () => {
          playFreq(MIDI_C4_FREQ);
          playFreq(MIDI_C4_FREQ * Math.pow(2, iv.semis / 12), 0.55);
        };
        grid.appendChild(card);
      }
      el.appendChild(grid);
    },
  };
```

3. CSS 加:

```css
  .iv-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .iv-card { background: var(--cream); border-radius: 12px; padding: 12px 14px; cursor: pointer; transition: transform .08s ease; }
  .iv-card:active { transform: scale(.96); }
  .iv-name { font-size: 16px; font-weight: 700; }
  .iv-meta { font-size: 12px; color: #6b655d; margin-top: 4px; }
  .iv-feel { font-size: 12px; color: var(--muted); margin-top: 2px; }
```

- [ ] **Step 3: 验证 + Commit**

```bash
awk '/^  <script>$/,/^  <\/script>$/' index.html | sed '1d;$d' > /tmp/app.js && node --check /tmp/app.js
node /tmp/smoke-polish.js
```

浏览器走查:乐理百科 → 音程表;13 张卡,不出现指板;点"纯五度"应先 C 后 G 先后响起;切回记忆练习,指板恢复。

```bash
git add index.html
git commit -m "feat: interval reference cards mode"
```

---

### Task 5: 冒烟测试补强 + 收尾

**Files:**
- Modify: `/tmp/smoke-polish.js`

- [ ] **Step 1: 加断言**

在 `console.log` 总结行之前加:

```js
// ---- 两级导航: 模式归组 ----
test('nav: 每个模式有合法 group,三大类都有模式', () => {
  const groups = new Set();
  for (const m of Object.values(modes)) {
    assert.ok(['quiz', 'tools', 'theory'].includes(m.group), m.name + ' 缺 group');
    groups.add(m.group);
  }
  assert.strictEqual(groups.size, 3);
});

// ---- 和弦字典: 高亮与根音 ----
test('chord: Am7 构成音高亮,根音用 root 样式', () => {
  state.mode = 'chord';
  modes.chord.root = 'A';
  modes.chord.symbol = 'm7';
  // A 在 5弦空弦 / 6弦5品;C 在 5弦3品
  assert.strictEqual(modes.chord.cellClass(5, 0), 'root');
  assert.strictEqual(modes.chord.cellClass(5, 3), 'hl');
  assert.strictEqual(modes.chord.cellClass(5, 1), ''); // A# 不是构成音
  assert.strictEqual(modes.chord.label(5, 0), 'A'); // 显示模式 note
  assert.strictEqual(modes.chord.label(5, 2), ''); // 非构成音不显示
});

// ---- 音程表: 不出指板 ----
test('interval: board=false 且挂 theory 组', () => {
  assert.strictEqual(modes.interval.board, false);
  assert.strictEqual(modes.interval.group, 'theory');
});
```

Run: `node /tmp/smoke-polish.js` → 预期 9 smoke tests passed

- [ ] **Step 2: 冒烟测试入库**

把 `/tmp/smoke-polish.js` 拷为 `tests/smoke.test.js`,文件头部沙箱里的绝对路径保持指向项目文件;确认 `node tests/smoke.test.js` 全绿。

```bash
git add tests/smoke.test.js
git commit -m "test: commit smoke tests"
```

- [ ] **Step 3: 浏览器全面走查**

`open index.html`:
- 三大类 + 子模式切换正常,模式记忆正常
- 和弦字典:Am7、C、G5 各看一遍;三种显示切换;22→24 品滚动
- 音程表:听 3 张卡;大小窗各看排版
- 猜音/找位置回归:答题、toast、统计都正常

---

## 完成标准

- `node tests/music.test.js` 全绿(含 chordNotes)
- `node tests/smoke.test.js` 9 条全绿
- 三分类导航 + 两个新模式浏览器走查通过
