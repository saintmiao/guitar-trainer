# 和弦字典:真实和弦图 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 和弦字典升级为真实按法图(手工开放和弦 + 横按指型平移 + 全板兜底),SVG 竖版和图带指法数字,点击琶音。

**Architecture:** 按法数据与查找逻辑进 music.js(纯数据,可单测:发音必须 ⊆ 构成音);SVG 图组件与模式 UI 在 index.html;`modes.chord` 改为 `board:false + content(el)`,全板视图时在 content 里重建 `#fretboard` 再调 `renderFretboard()`。

**Tech Stack:** 原生 HTML/JS/CSS,Node assert 单测 + vm DOM 桩冒烟测试。

**设计文档:** `docs/superpowers/specs/2026-08-17-chord-diagrams-design.md`

**关键标识符(music.js 现状):** `NOTE_NAMES`(12 升号)、`STRING_OPEN_NOTE`([null,'E','B','G','D','A','E'],1=高E 6=低E)、`noteIndex(name)`、`pitchName(stringNo, fret)`、`frequency(stringNo, fret)`、`CHORD_TYPES`、`chordNotes(root, symbol)`。**按法数组统一 6弦→1弦 顺序**,弦号 = `6 - i`。

**文件结构:**
- Modify: `music.js` — CHORD_SHAPES + BARRE_SHAPES + chordShape
- Modify: `tests/music.test.js` — 按法数据校验 + chordShape 查找测试
- Modify: `index.html` — SVG 图组件 + chord 模式改 board:false、切换链接、琶音
- Modify: `tests/smoke.test.js` — 新冒烟断言

---

### Task 1: music.js 按法数据与 chordShape(TDD)

**Files:**
- Modify: `music.js`(在 `chordNotes` 之后、`candidatePositions` 之前插入;返回对象加导出)
- Test: `tests/music.test.js`

- [ ] **Step 1: 写失败测试**

在 `tests/music.test.js` 末尾(console.log 总结行之前)加:

```js
// ---- 和弦按法数据 ----
function shapeNotes(frets) {
  // frets: 6弦→1弦,'x'=不弹
  return frets.map((v, i) => v === 'x' ? null : Music.pitchName(6 - i, v)).filter(Boolean);
}

test('CHORD_SHAPES: 每个按法发音 ⊆ 构成音且含根音', () => {
  for (const [name, shape] of Object.entries(Music.CHORD_SHAPES)) {
    assert.strictEqual(shape.frets.length, 6, name);
    assert.strictEqual(shape.fingers.length, 6, name);
    // 解析根音/类型:endsWith 某 symbol 且剩余部分是合法音名(空 symbol 最先匹配但会被音名校验挡掉)
    const t = Music.CHORD_TYPES.find(t => name.endsWith(t.symbol) && Music.NOTE_NAMES.includes(name.slice(0, name.length - t.symbol.length)));
    assert.ok(t, name + ' 无法解析根音/类型');
    const root = name.slice(0, name.length - t.symbol.length);
    const tones = Music.chordNotes(root, t.symbol);
    const sounded = shapeNotes(shape.frets);
    for (const n of sounded) assert.ok(tones.includes(n), name + ' 出现构成音外音 ' + n);
    assert.ok(sounded.includes(root), name + ' 缺根音');
  }
});

test('BARRE_SHAPES: base=1 时发音 ⊆ 构成音且含根音', () => {
  const roots = { E: 'F', A: 'A#' }; // E型 base1 根音=6弦1品=F;A型 base1 根音=5弦1品=A#
  for (const [form, bySymbol] of Object.entries(Music.BARRE_SHAPES)) {
    for (const [symbol, shape] of Object.entries(bySymbol)) {
      const tones = Music.chordNotes(roots[form], symbol);
      const sounded = shapeNotes(shape.rel); // base=1 时绝对品=相对品
      for (const n of sounded) assert.ok(tones.includes(n), form + '/' + symbol + ' 出现构成音外音 ' + n);
      assert.ok(sounded.includes(roots[form]), form + '/' + symbol + ' 缺根音');
    }
  }
});

test('chordShape: 手工表 / 横按平移 / 回退', () => {
  assert.deepStrictEqual(Music.chordShape('C', ''), Music.CHORD_SHAPES['C']);
  const fsharp = Music.chordShape('F#', '');
  assert.strictEqual(fsharp.base, 2); // F# 在 6弦2品 → E型 base2
  assert.deepStrictEqual(fsharp.frets, [2, 4, 4, 3, 2, 2]);
  assert.deepStrictEqual(Music.chordShape('D', 'm7'), Music.CHORD_SHAPES['Dm7']);
  assert.strictEqual(Music.chordShape('C', 'aug'), null); // 无按法 → 回退
  const csharpm = Music.chordShape('C#', 'm');
  assert.strictEqual(csharpm.base, 4); // C# 在 6弦9品(E型)/5弦4品(A型),取较低把位 → A型 base4
  assert.deepStrictEqual(csharpm.frets, ['x', 4, 6, 6, 5, 4]);
});
```

注意最后一条:C#m 根音在 6 弦 9 品(E 型 base9)和 5 弦 4 品(A 型 base4),取较低 → A 型 base4,frets = ['x',4,6,6,5,4]。

Run: `node tests/music.test.js`
Expected: FAIL(Music.CHORD_SHAPES is undefined)

- [ ] **Step 2: 实现**

在 `music.js` 的 `chordNotes` 之后加:

```js
// frets/fingers: 6弦→1弦;'x'=不弹,0=空弦;fingers 中 null=不弹,0=空弦,1-4=手指
const CHORD_SHAPES = {
  'C':      { frets: ['x', 3, 2, 0, 1, 0], fingers: [null, 3, 2, 0, 1, 0], base: 1 },
  'D':      { frets: ['x', 'x', 0, 2, 3, 2], fingers: [null, null, 0, 1, 3, 2], base: 1 },
  'E':      { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], base: 1 },
  'F':      { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], base: 1 },
  'G':      { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], base: 1 },
  'A':      { frets: ['x', 0, 2, 2, 2, 0], fingers: [null, 0, 1, 2, 3, 0], base: 1 },
  'Am':     { frets: ['x', 0, 2, 2, 1, 0], fingers: [null, 0, 2, 3, 1, 0], base: 1 },
  'Dm':     { frets: ['x', 'x', 0, 2, 3, 1], fingers: [null, null, 0, 2, 3, 1], base: 1 },
  'Em':     { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], base: 1 },
  'A7':     { frets: ['x', 0, 2, 0, 2, 0], fingers: [null, 0, 2, 0, 3, 0], base: 1 },
  'B7':     { frets: ['x', 2, 1, 2, 0, 2], fingers: [null, 2, 1, 3, 0, 4], base: 1 },
  'C7':     { frets: ['x', 3, 2, 3, 1, 0], fingers: [null, 3, 2, 4, 1, 0], base: 1 },
  'D7':     { frets: ['x', 'x', 0, 2, 1, 2], fingers: [null, null, 0, 2, 1, 3], base: 1 },
  'E7':     { frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], base: 1 },
  'G7':     { frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], base: 1 },
  'Am7':    { frets: ['x', 0, 2, 0, 1, 0], fingers: [null, 0, 2, 0, 1, 0], base: 1 },
  'Dm7':    { frets: ['x', 'x', 0, 2, 1, 1], fingers: [null, null, 0, 2, 1, 1], base: 1 },
  'Em7':    { frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], base: 1 },
  'Amaj7':  { frets: ['x', 0, 2, 1, 2, 0], fingers: [null, 0, 2, 1, 3, 0], base: 1 },
  'Cmaj7':  { frets: ['x', 3, 2, 0, 0, 0], fingers: [null, 3, 2, 0, 0, 0], base: 1 },
  'Dmaj7':  { frets: ['x', 'x', 0, 2, 2, 2], fingers: [null, null, 0, 1, 2, 3], base: 1 },
  'Emaj7':  { frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 2, 1, 0, 0], base: 1 },
  'Fmaj7':  { frets: ['x', 'x', 3, 2, 1, 0], fingers: [null, null, 3, 2, 1, 0], base: 1 },
  'Gmaj7':  { frets: [3, 2, 0, 0, 0, 2], fingers: [2, 1, 0, 0, 0, 3], base: 1 },
  'Bm7♭5':  { frets: ['x', 2, 3, 2, 3, 'x'], fingers: [null, 1, 3, 2, 4, null], base: 1 },
  'Asus2':  { frets: ['x', 0, 2, 2, 0, 0], fingers: [null, 0, 1, 2, 0, 0], base: 1 },
  'Dsus2':  { frets: ['x', 'x', 0, 2, 3, 0], fingers: [null, null, 0, 1, 3, 0], base: 1 },
  'Esus2':  { frets: [0, 2, 4, 4, 0, 0], fingers: [0, 1, 3, 4, 0, 0], base: 1 },
  'Asus4':  { frets: ['x', 0, 2, 2, 3, 0], fingers: [null, 0, 1, 2, 3, 0], base: 1 },
  'Dsus4':  { frets: ['x', 'x', 0, 2, 3, 3], fingers: [null, null, 0, 1, 2, 3], base: 1 },
  'Esus4':  { frets: [0, 2, 2, 2, 0, 0], fingers: [0, 2, 3, 4, 0, 0], base: 1 },
  'E5':     { frets: [0, 2, 2, 'x', 'x', 'x'], fingers: [0, 1, 2, null, null, null], base: 1 },
  'A5':     { frets: ['x', 0, 2, 2, 'x', 'x'], fingers: [null, 0, 1, 2, null, null], base: 1 },
  'D5':     { frets: ['x', 'x', 0, 2, 3, 'x'], fingers: [null, null, 0, 1, 3, null], base: 1 },
  'G5':     { frets: [3, 5, 5, 'x', 'x', 'x'], fingers: [1, 3, 4, null, null, null], base: 1 },
  'C5':     { frets: ['x', 3, 5, 5, 'x', 'x'], fingers: [null, 1, 3, 4, null, null], base: 1 },
};

// 可移动横按指型:rel 为相对品位(1=横按品),绝对品 = rel + base - 1
const BARRE_SHAPES = {
  E: {
    '':   { rel: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1] },
    'm':  { rel: [1, 3, 3, 1, 1, 1], fingers: [1, 3, 4, 1, 1, 1] },
    '7':  { rel: [1, 3, 1, 2, 1, 1], fingers: [1, 3, 1, 2, 1, 1] },
    'm7': { rel: [1, 3, 1, 1, 1, 1], fingers: [1, 3, 1, 1, 1, 1] },
  },
  A: {
    '':   { rel: ['x', 1, 3, 3, 3, 1], fingers: [null, 1, 3, 3, 3, 1] },
    'm':  { rel: ['x', 1, 3, 3, 2, 1], fingers: [null, 1, 3, 4, 2, 1] },
    '7':  { rel: ['x', 1, 3, 1, 3, 1], fingers: [null, 1, 3, 1, 2, 1] },
    'm7': { rel: ['x', 1, 3, 1, 2, 1], fingers: [null, 1, 3, 1, 2, 1] },
  },
};

function chordShape(root, symbol) {
  const hit = CHORD_SHAPES[root + symbol];
  if (hit) return hit;
  if (!['', 'm', '7', 'm7'].includes(symbol) || !NOTE_NAMES.includes(root)) return null;
  const eBase = (noteIndex(root) - noteIndex('E') + 12) % 12; // 根音在 6 弦的品位
  const aBase = (noteIndex(root) - noteIndex('A') + 12) % 12; // 根音在 5 弦的品位
  const cands = [];
  if (eBase >= 1 && eBase <= 12) cands.push({ form: 'E', base: eBase });
  if (aBase >= 1 && aBase <= 12) cands.push({ form: 'A', base: aBase });
  if (!cands.length) return null;
  cands.sort((x, y) => x.base - y.base || (x.form === 'E' ? -1 : 1));
  const { form, base } = cands[0];
  const shape = BARRE_SHAPES[form][symbol];
  return {
    frets: shape.rel.map(v => v === 'x' ? 'x' : v + base - 1),
    fingers: shape.fingers,
    base,
  };
}
```

返回对象(music.js 末尾 `return { ... }`)加:`CHORD_SHAPES, BARRE_SHAPES, chordShape`。

- [ ] **Step 3: 跑测试**

Run: `node tests/music.test.js`
Expected: 22 tests passed(19 旧 + 3 新;若按法数据有错,测试会报具体的和弦名与外音)

- [ ] **Step 4: Commit**

```bash
git add music.js tests/music.test.js
git commit -m "feat: chord shape data and chordShape lookup in music.js"
```

---

### Task 2: SVG 和弦图组件 + chord 模式改造

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 和弦图组件**

在 `playFreq` 之后(音频区附近)加:

```js
  // shape.frets: 6弦→1弦
  function chordDiagramEl(shape) {
    const L = 30, T = 34, SW = 26, FH = 36, W = 180, H = 205;
    const X = i => L + i * SW;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
    for (let i = 0; i < 6; i++) s += `<line x1="${X(i)}" y1="${T}" x2="${X(i)}" y2="${T + 4 * FH}" stroke="#1A1A1A" stroke-width="1.5"/>`;
    for (let f = 0; f <= 4; f++) s += `<line x1="${L}" y1="${T + f * FH}" x2="${L + 5 * SW}" y2="${T + f * FH}" stroke="#1A1A1A" stroke-width="${f === 0 && shape.base === 1 ? 4 : 1.5}"/>`;
    for (let i = 0; i < 6; i++) {
      const v = shape.frets[i];
      if (v === 'x') s += `<text x="${X(i)}" y="${T - 13}" text-anchor="middle" font-size="14" fill="#9a938a">×</text>`;
      else if (v === 0) s += `<circle cx="${X(i)}" cy="${T - 16}" r="5" fill="none" stroke="#1A1A1A" stroke-width="1.5"/>`;
    }
    for (let i = 0; i < 6; i++) {
      const v = shape.frets[i];
      if (typeof v !== 'number' || v === 0) continue;
      const rel = v - shape.base + 1;
      if (rel < 1 || rel > 4) continue;
      const cy = T + (rel - 0.5) * FH;
      s += `<circle cx="${X(i)}" cy="${cy}" r="10" fill="#1A1A1A"/>`;
      const fg = shape.fingers[i];
      if (fg) s += `<text x="${X(i)}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${fg}</text>`;
    }
    if (shape.base > 1) s += `<text x="${L - 14}" y="${T + FH * 0.5 + 4}" text-anchor="end" font-size="12" fill="#9a938a">${shape.base}fr</text>`;
    s += '</svg>';
    const wrap = document.createElement('div');
    wrap.className = 'chord-diagram';
    wrap.innerHTML = s;
    wrap.onclick = () => {
      let d = 0;
      for (let i = 0; i < 6; i++) {
        const v = shape.frets[i];
        if (v === 'x') continue;
        playFreq(Music.frequency(6 - i, v), d);
        d += 0.12;
      }
    };
    return wrap;
  }
```

CSS 加(放在 `.iv-feel` 规则后):

```css
  .chord-diagram { display: flex; justify-content: center; cursor: pointer; }
  .board-toggle { text-align: center; font-size: 13px; color: var(--muted); cursor: pointer; text-decoration: underline; margin-top: 10px; }
```

- [ ] **Step 2: chord 模式改 board:false + content**

把 `modes.chord` 整个定义替换为:

```js
  // ---------- 模式: 和弦字典 ----------
  modes.chord = {
    name: '和弦字典',
    group: 'tools',
    board: false,
    root: 'C',
    symbol: '',
    showAll: false,
    start() { this.showAll = false; setMessage('', ''); },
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
    content(el) {
      const shape = Music.chordShape(this.root, this.symbol);
      if (shape && !this.showAll) {
        el.appendChild(chordDiagramEl(shape));
        const t = document.createElement('div');
        t.className = 'board-toggle';
        t.textContent = '在全板查看构成音';
        t.onclick = () => { this.showAll = true; render(); };
        el.appendChild(t);
      } else {
        const fb = document.createElement('div');
        fb.id = 'fretboard';
        el.appendChild(fb);
        renderFretboard();
        if (shape) {
          const t = document.createElement('div');
          t.className = 'board-toggle';
          t.textContent = '返回和弦图';
          t.onclick = () => { this.showAll = false; render(); };
          el.appendChild(t);
        }
      }
    },
  };
```

注意:
- 模式注册表上方的契约注释里,`content(el)` 的说明保持不变即可
- 冒烟桩里 `renderFretboard` 依赖 `getElementById('fretboard')` 能找到 content 新建的 div(shim 已有树搜索 + appendChild 复活),无需改 shim

- [ ] **Step 3: 验证 + Commit**

```bash
awk '/^  <script>$/,/^  <\/script>$/' index.html | sed '1d;$d' > /tmp/app.js && node --check /tmp/app.js
node tests/smoke.test.js
```

预期:语法无错,12 条冒烟全绿。

```bash
git add index.html
git commit -m "feat: chord diagram view with arpeggio playback"
```

---

### Task 3: 冒烟测试补强 + 收尾走查

**Files:**
- Modify: `tests/smoke.test.js`

- [ ] **Step 1: 加断言**

在 `console.log` 总结行之前加(沿用文件内既有的 makeEl / sandbox 绑定方式):

```js
// ---- 和弦图: 有图出 SVG,无图回退全板 ----
test('chord: C 有按法图,content 出 SVG;切全板再切回', () => {
  state.mode = 'chord';
  modes.chord.root = 'C';
  modes.chord.symbol = '';
  modes.chord.showAll = false;
  const el = makeEl();
  modes.chord.content(el);
  assert.strictEqual(el.children[0].className, 'chord-diagram');
  assert.ok(el.children[0].innerHTML.includes('<svg'));
  assert.strictEqual(el.children[1].textContent, '在全板查看构成音');
  el.children[1].onclick(); // 切到全板(内部走 render,不报错即可)
  assert.strictEqual(modes.chord.showAll, true);
});

test('chord: aug 无按法,回退全板且无切换链接', () => {
  state.mode = 'chord';
  modes.chord.root = 'C';
  modes.chord.symbol = 'aug';
  modes.chord.showAll = false;
  const el = makeEl();
  modes.chord.content(el);
  assert.strictEqual(el.children[0].id, 'fretboard');
  assert.strictEqual(el.children.length, 1);
});
```

注意:第二条里 content 会调 `renderFretboard()`,它走 `document.getElementById('fretboard')` —— shim 树搜索应能找到刚 append 进 el 的 div;若 el 不在任何已注册根下导致找不到,把 el 换成 `document.getElementById('board-wrap')`(先 `wrap.innerHTML = ''` 清掉旧子节点)。

Run: `node tests/smoke.test.js` → 预期 14 smoke tests passed

- [ ] **Step 2: Commit**

```bash
git add tests/smoke.test.js
git commit -m "test: chord diagram smoke coverage"
```

- [ ] **Step 3: 浏览器全面走查**

`open index.html`:
- 和弦字典:C(开放图,6弦× 标记)、Am7、G5(3弦后 ×)、F#(E 型 2fr)、C#m(A 型 4fr)、Bm7♭5(手工图)
- 点图听琶音(应 6→1 弦依次发声,跳过 × 弦)
- "在全板查看构成音"⇄"返回和弦图"切换正常
- C+aug 回退全板,无切换链接
- 回归:对照表/猜音/找位置/音程表正常,模式记忆正常

---

## 完成标准

- `node tests/music.test.js` 全绿(含按法数据校验:每个按法发音 ⊆ 构成音且含根音)
- `node tests/smoke.test.js` 14 条全绿
- 和弦图浏览器走查通过
