const vm = require('vm');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

function makeEl() {
  const classes = new Set();
  const el = {
    children: [], style: {}, dataset: {}, offsetWidth: 0, _dead: false,
    classList: {
      add: c => classes.add(c),
      remove: c => classes.delete(c),
      contains: c => classes.has(c),
    },
    set className(v) { classes.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => classes.add(c)); },
    get className() { return [...classes].join(' '); },
    set innerHTML(v) {
      for (const c of this.children) c._dead = true; // innerHTML 清空 = 子树从 DOM 移除
      this.children = [];
      this._html = v;
    },
    get innerHTML() { return this._html || ''; },
    appendChild(c) { c._dead = false; this.children.push(c); return c; },
    insertAdjacentText(pos, t) { this.textContent = (this.textContent || '') + t; },
    addEventListener() {},
    querySelector: () => null,
  };
  return el;
}

const ids = {};
// 在已注册根元素的子树中递归查找 id;被 innerHTML 清掉的(_dead)节点等同已移除
function findInTree(el, id) {
  if (el._dead) return null;
  if (el.id === id) return el;
  for (const c of el.children || []) {
    const hit = findInTree(c, id);
    if (hit) return hit;
  }
  return null;
}
function byId(id) {
  for (const root of Object.values(ids)) {
    const hit = findInTree(root, id);
    if (hit) return hit;
  }
  const cached = ids[id];
  if (cached) return cached._dead ? null : cached;
  return (ids[id] = makeEl());
}

// 模拟 index.html 静态标记: <div id="board-wrap"><div id="fretboard"></div></div>
const boardWrapEl = byId('board-wrap');
const initialFb = makeEl();
initialFb.id = 'fretboard';
boardWrapEl.appendChild(initialFb);
ids['fretboard'] = initialFb;

const timers = [];
const store = {};

const sandbox = {
  console,
  document: {
    createElement: () => makeEl(),
    createTextNode: t => ({ text: t }),
    getElementById: byId,
    addEventListener() {},
  },
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  },
  setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
  clearTimeout: () => {},
  AudioContext: function () {
    return {
      currentTime: 0, state: 'running', resume() {}, destination: {},
      createOscillator: () => ({ type: '', frequency: {}, connect: () => ({ connect() {} }), start() {}, stop() {} }),
      createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: () => ({ connect() {} }) }),
    };
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'music.js'), 'utf8'), sandbox);
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const htmlLines = html.split('\n');
const scriptStart = htmlLines.indexOf('  <script>');
const scriptEnd = htmlLines.indexOf('  </script>');
if (scriptStart === -1 || scriptEnd === -1 || scriptEnd <= scriptStart) {
  throw new Error('index.html 中未找到 "  <script>" / "  </script>" 标记行,无法提取内联脚本');
}
const appSrc = htmlLines.slice(scriptStart + 1, scriptEnd).join('\n');
vm.runInContext(appSrc, sandbox);

const { modes, state, Music, loadSettings } = vm.runInContext('({ modes, state, Music, loadSettings })', sandbox);
sandbox.loadSettings = loadSettings;
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

// ---- find 模式: 完成后不自动跳题,出现「下一题」按钮 ----
test('find: 点齐后无自动跳题定时器,出现下一题按钮', () => {
  state.mode = 'find';
  const q = {
    note: 'G',
    targetStrings: [3],
    targets: [{ string: 3, fret: 0, note: 'G' }, { string: 3, fret: 12, note: 'G' }],
    allPositions: [{ string: 3, fret: 0, note: 'G' }, { string: 3, fret: 12, note: 'G' }, { string: 1, fret: 3, note: 'G' }],
  };
  const orig = Music.generateFindNote;
  Music.generateFindNote = () => q;
  timers.length = 0;
  modes.find.start();
  modes.find.onCellClick(3, 0);
  modes.find.onCellClick(3, 12);
  assert.strictEqual(modes.find.done, true);
  assert.strictEqual(timers.length, 0, '不应有自动跳题定时器');
  const pad = byId('answers');
  modes.find.answerPad(pad);
  assert.strictEqual(pad.children.length, 1);
  assert.strictEqual(pad.children[0].textContent, '下一题 →');
  // 点下一题 → start 被重新调用(题目重新生成)
  let restarted = 0;
  Music.generateFindNote = () => { restarted++; return q; };
  pad.children[0].onclick();
  assert.strictEqual(restarted, 1);
  assert.strictEqual(modes.find.done, false);
  Music.generateFindNote = orig;
});

test('find: 未完成时 answerPad 不出按钮', () => {
  state.mode = 'find';
  const orig = Music.generateFindNote;
  Music.generateFindNote = () => ({
    note: 'G', targetStrings: [3],
    targets: [{ string: 3, fret: 0, note: 'G' }],
    allPositions: [{ string: 3, fret: 0, note: 'G' }],
  });
  modes.find.start();
  const pad = byId('answers');
  modes.find.answerPad(pad);
  assert.strictEqual(pad.children.length, 0);
  Music.generateFindNote = orig;
});

// ---- guess 模式: 答对后锁定 ----
test('guess: 答对后锁定,重复作答无效,按钮 disabled', () => {
  state.mode = 'guess';
  const orig = Music.generateGuessNote;
  Music.generateGuessNote = () => ({ string: 3, fret: 0, note: 'G' });
  modes.find.done = false;
  modes.guess.start();
  assert.strictEqual(modes.guess.locked, false);
  modes.guess.answer('G');
  assert.strictEqual(modes.guess.locked, true);
  assert.ok(byId('toast').classList.contains('show'), '作答后 toast 应弹出');
  assert.ok(byId('toast').classList.contains('ok'), '答对 toast 应为 ok 样式');
  const msgAfterCorrect = byId('message').textContent;
  modes.guess.answer('A'); // 锁定后再答,消息不应变化
  assert.strictEqual(byId('message').textContent, msgAfterCorrect);
  const pad = byId('answers');
  modes.guess.answerPad(pad);
  assert.ok(pad.children.length > 0);
  assert.ok(pad.children.every(b => b.disabled === true));
  modes.guess.start(); // 下一题解锁
  assert.strictEqual(modes.guess.locked, false);
  Music.generateGuessNote = orig;
});

// ---- loadSettings: 非法 fretMin/fretMax 回退 ----
test('loadSettings: NaN 品位回退为 0/fretCount', () => {
  store['guitar-trainer-settings'] = JSON.stringify({
    mode: 'guess', display: 'note', key: 'C', fretCount: 12,
    filters: { pool: 'natural', strings: [1, 2], fretMin: 'abc', fretMax: 99 },
  });
  sandbox.loadSettings();
  assert.strictEqual(state.filters.fretMin, 0);
  assert.strictEqual(state.filters.fretMax, 12);
});

// ---- 统计: 按玩法独立,首试答对才计入 ----
test('stats: 猜音找位置分开统计,首试答对累计正确率和连对', () => {
  state.mode = 'guess';
  state.stats = { guess: { total: 0, correct: 0, streak: 0, best: 0, timeSum: 0, timeN: 0 }, find: { total: 0, correct: 0, streak: 0, best: 0, timeSum: 0, timeN: 0 }, ctone: { total: 0, correct: 0, streak: 0, best: 0, timeSum: 0, timeN: 0 } };
  const orig = Music.generateGuessNote;
  Music.generateGuessNote = () => ({ string: 3, fret: 0, note: 'G' });
  modes.guess.start();
  modes.guess.answer('G');
  assert.strictEqual(state.stats.guess.total, 1);
  assert.strictEqual(state.stats.guess.correct, 1);
  assert.strictEqual(state.stats.guess.streak, 1);
  assert.strictEqual(state.stats.guess.best, 1);
  assert.strictEqual(state.stats.guess.timeN, 1, '完成一题应累计计时');
  assert.ok(state.stats.guess.timeSum >= 0);
  modes.guess.start();
  modes.guess.answer('A'); // 首试错
  modes.guess.answer('G'); // 再对也不计正确
  assert.strictEqual(state.stats.guess.total, 2);
  assert.strictEqual(state.stats.guess.correct, 1);
  assert.strictEqual(state.stats.guess.streak, 0);
  assert.strictEqual(state.stats.guess.best, 1);
  assert.strictEqual(state.stats.guess.timeN, 2, '首试错的完成也计一次时长');
  assert.deepStrictEqual(state.stats.find, { total: 0, correct: 0, streak: 0, best: 0, timeSum: 0, timeN: 0 }, '找位置统计不应受影响');
  // best 持久化到存档,其余不持久
  const saved = JSON.parse(store['guitar-trainer-settings']);
  assert.deepStrictEqual(saved.bestStreak, { guess: 1, find: 0, ctone: 0 });
  assert.strictEqual(saved.stats, undefined);
  Music.generateGuessNote = orig;
});

// ---- 显示模式: 答案按钮跟随 简谱/唱名 ----
test('guess: 答案按钮文字跟随显示模式', () => {
  state.mode = 'guess';
  state.key = 'C';
  const orig = Music.generateGuessNote;
  Music.generateGuessNote = () => ({ string: 3, fret: 0, note: 'G' });
  modes.guess.start();
  const pad = byId('answers');
  const firstLabel = () => {
    pad.children.length = 0;
    modes.guess.answerPad(pad);
    return pad.children[0].textContent; // 自然音池第一个是 C
  };
  state.display = 'note';
  assert.strictEqual(firstLabel(), 'C');
  state.display = 'degree';
  assert.strictEqual(firstLabel(), '1');
  state.display = 'solfege';
  assert.strictEqual(firstLabel(), 'Do');
  state.display = 'note';
  Music.generateGuessNote = orig;
});

// ---- 导航: 分组页签点击不崩溃 ----
test('nav: 点击所有分组页签不报错,mode 始终有效', () => {
  const renderNav = vm.runInContext('renderNav', sandbox);
  state.mode = 'guess';
  const nav = byId('nav');
  renderNav();
  const count = nav.children[0].children.length; // 第一行是分组页签
  assert.strictEqual(count, 3, '应有三个分组页签');
  for (let i = 0; i < count; i++) {
    renderNav(); // 每次重新渲染,拿到新鲜按钮与闭包
    const btn = nav.children[0].children[i];
    btn.onclick(); // 不应抛错(空分组直接返回)
    assert.ok(modes[state.mode], `点击分组页签 ${btn.textContent} 后 state.mode 应指向有效模式,实际为 ${state.mode}`);
  }
});

// ---- 两级导航: 模式归组 ----
test('nav: 每个模式有合法 group,三大类都有模式', () => {
  const groups = new Set();
  for (const m of Object.values(modes)) {
    assert.ok(['quiz', 'tools', 'theory'].includes(m.group), m.name + ' 缺 group');
    groups.add(m.group);
  }
  assert.strictEqual(groups.size, 3);
});

// ---- 品数调整: 自定义品位区间不被吞 ----
test('品数: 全板区间跟随品数,自定义区间保持', () => {
  const render = vm.runInContext('render', sandbox);
  const fretCountSel = () => {
    render();
    return byId('controls').children
      .filter(g => g.children[0] && g.children[0].textContent === '品数')[0].children[1];
  };
  state.mode = 'reference';
  // 全板区间: 品数12 + 品位0-12 → 调15,跟随为15
  state.fretCount = 12; state.filters.fretMin = 0; state.filters.fretMax = 12;
  let sel = fretCountSel();
  sel.value = '15'; sel.onchange();
  assert.strictEqual(state.filters.fretMax, 15, '全板区间应跟随品数');
  // 自定义区间: 品位改为0-5 → 调24,保持5
  state.filters.fretMax = 5;
  sel = fretCountSel();
  sel.value = '24'; sel.onchange();
  assert.strictEqual(state.filters.fretMax, 5, '自定义区间不应被吞');
  // 钳制仍生效: 自定义0-20 → 调12,钳为12
  state.filters.fretMax = 20;
  sel = fretCountSel();
  sel.value = '12'; sel.onchange();
  assert.strictEqual(state.filters.fretMax, 12, '超出新品数仍应钳制');
});

// ---- 和弦字典: 高亮与根音 ----
test('chord: Am7 构成音高亮,根音用 root 样式', () => {
  state.mode = 'chord';
  state.display = 'note';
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

// ---- 音程表: 和弦构成表左右两列(窄屏换行),音程单张速查表 ----
test('interval: 三和弦/七和弦装两列容器,音程 14 行速查表', () => {
  const el = makeEl();
  modes.interval.content(el);
  const cols = el.children[0];
  assert.strictEqual(cols.className, 'iv-cols');
  assert.strictEqual(cols.children.length, 2); // 三和弦/七和弦两列
  const [triSec, sevSec] = cols.children;
  assert.strictEqual(triSec.className, 'iv-col');
  assert.ok(triSec.children[0].textContent.includes('三和弦'));
  assert.strictEqual(triSec.children[1].children.length, 6); // 三和弦 6 行
  assert.ok(sevSec.children[0].textContent.includes('七和弦'));
  const sev = sevSec.children[1];
  assert.strictEqual(sev.children.length, 4); // 七和弦 4 行,带构成逻辑
  assert.ok(sev.children[0].innerHTML.includes('大三和弦 + 大七度'));
  assert.ok(sev.children[3].innerHTML.includes('减三和弦 + 小七度'));
  const ivH = el.children[1];
  assert.strictEqual(ivH.className, 'iv-h');
  assert.ok(ivH.textContent.includes('音程'));
  const ivBox = el.children[2];
  assert.strictEqual(ivBox.className, 'iv-deg');
  assert.strictEqual(ivBox.children.length, 14); // 13 音程 + 三全音重复一次
  const html = ivBox.children.map(x => x.innerHTML).join('');
  assert.ok(html.includes('增四度'));
  assert.ok(html.includes('减五度'));
  assert.ok(html.includes('三度'));
  // 度数列仅组首显示: 纯一度行带"一度",小二度行(二度组首)带"二度",大二度行为空
  const deg = i => (ivBox.children[i].innerHTML.match(/iv-degcell">([^<]*)</) || [])[1];
  assert.strictEqual(deg(0), '一度');
  assert.strictEqual(deg(1), '二度');
  assert.strictEqual(deg(2), '');
});

// ---- board:false 往返: 切回指板模式无残留卡片 ----
test('interval→reference: 切回指板模式后 board-wrap 无残留 iv-grid', () => {
  const render = vm.runInContext('render', sandbox);
  state.mode = 'interval';
  modes.interval.start(); render();
  state.mode = 'reference';
  modes.reference.start(); render();
  const wrap = byId('board-wrap');
  assert.ok(!wrap.children.some(c => (c.className || '').includes('iv-deg')));
  assert.ok(wrap.children.some(c => c.id === 'fretboard'));
});

// ---- 和弦图: 有图时多张标注图横排在上,全板在下 ----
test('chord: C 出 4 张带标注的按法图 + 全板', () => {
  state.mode = 'chord';
  state.fretCount = 12;
  modes.chord.root = 'C';
  modes.chord.symbol = '';
  const el = makeEl();
  modes.chord.content(el);
  const row = el.children[0];
  assert.strictEqual(row.className, 'chord-diagrams');
  assert.strictEqual(row.children.length, 4);
  assert.ok(row.children[0].children[0].innerHTML.includes('<svg'));
  assert.deepStrictEqual(row.children.map(c => c.children[1].textContent), ['开放按法', 'A 型·3fr', 'G 型·5fr', 'E 型·8fr']);
  assert.strictEqual(el.children[1].id, 'fretboard');
});

// ---- 高把位: 品数调 24 后 C 出 9 张图 ----
test('chord: 品数 24 时 C 出 9 张按法图(含八度高把位)', () => {
  state.mode = 'chord';
  modes.chord.root = 'C';
  modes.chord.symbol = '';
  state.fretCount = 24;
  const el = makeEl();
  modes.chord.content(el);
  assert.strictEqual(el.children[0].children.length, 9);
  assert.strictEqual(el.children[0].children[8].children[1].textContent, 'E 型·20fr');
  state.fretCount = 12;
});

// ---- maj7 横按指型: Cmaj7 出 5 张图 ----
test('chord: Cmaj7 出 5 张按法图(开放 + A/G/E/D 型)', () => {
  state.mode = 'chord';
  state.fretCount = 12;
  modes.chord.root = 'C';
  modes.chord.symbol = 'maj7';
  const el = makeEl();
  modes.chord.content(el);
  const row = el.children[0];
  assert.strictEqual(row.children.length, 5);
  assert.deepStrictEqual(row.children.map(c => c.children[1].textContent),
    ['开放按法', 'A 型·3fr', 'G 型·5fr', 'E 型·8fr', 'D 型·10fr']);
});

// ---- 按法点亮: 点的音属于哪张图,就点亮那张图的全板位置 ----
test('chord: 点 3弦2品 点亮开放 D 的四个位置,再点取消', () => {
  state.mode = 'chord';
  modes.chord.root = 'D';
  modes.chord.symbol = '';
  modes.chord.picked = null;
  modes.chord.onCellClick(3, 2); // 3弦2品 A,属于开放按法
  assert.strictEqual(modes.chord.picked, 0);
  assert.strictEqual(modes.chord.cellClass(1, 2), 'hl picked'); // 1弦2品 F#
  assert.strictEqual(modes.chord.cellClass(4, 0), 'root picked'); // 4弦空弦 D
  assert.strictEqual(modes.chord.cellClass(2, 3), 'root picked'); // 2弦3品 D
  assert.strictEqual(modes.chord.cellClass(5, 5), 'root'); // 5弦5品 D 属于 A 型横按,不亮
  assert.strictEqual(modes.chord.cellClass(6, 2), 'hl'); // 6弦2品 F# 是构成音但不属于开放按法,不亮
  const el = makeEl();
  modes.chord.content(el);
  assert.ok(el.children[0].children[0].className.includes('active'), '对应按法图应有 active 框');
  modes.chord.onCellClick(3, 2); // 再点同一张图的位置 → 取消
  assert.strictEqual(modes.chord.picked, null);
  assert.strictEqual(modes.chord.cellClass(1, 2), 'hl');
  modes.chord.onCellClick(6, 2); // 6弦2品 F# 不属于任何按法图,只发音不点亮
  assert.strictEqual(modes.chord.picked, null);
  modes.chord.picked = 1;
  modes.chord.start(); // 重新开始/切模式清除点亮
  assert.strictEqual(modes.chord.picked, null);
});

test('chord: Caug 出 A/E 两型按法图 + 全板', () => {
  state.mode = 'chord';
  state.fretCount = 12;
  modes.chord.root = 'C';
  modes.chord.symbol = 'aug';
  const wrap = byId('board-wrap'); // content 内会调 renderFretboard,需挂在已注册根下
  wrap.innerHTML = '';
  modes.chord.content(wrap);
  const row = wrap.children[0];
  assert.strictEqual(row.className, 'chord-diagrams');
  assert.deepStrictEqual(row.children.map(c => c.children[1].textContent), ['A 型·3fr', 'E 型·8fr']);
  assert.strictEqual(wrap.children[1].id, 'fretboard');
});

// ---- 和弦模式切走: 不残留和弦图 ----
test('chord→reference: 切走后 board-wrap 只剩 fretboard', () => {
  const render = vm.runInContext('render', sandbox);
  state.mode = 'chord';
  modes.chord.root = 'C';
  modes.chord.symbol = '';
  render(); // wrap 下有 .chord-diagram + #fretboard
  state.mode = 'reference';
  modes.reference.start();
  render();
  const wrap = byId('board-wrap');
  assert.ok(!wrap.children.some(c => (c.className || '').includes('chord-diagram')), '和弦图不应残留');
  assert.strictEqual(wrap.children.filter(c => c.id === 'fretboard').length, 1);
});

// ---- 反向点亮: 点和弦图 → 全板该按法位置点亮,与点板音互通 ----
test('chord: 点开放按法图点亮全板,点板音可取消', () => {
  state.mode = 'chord';
  state.fretCount = 12;
  modes.chord.root = 'C';
  modes.chord.symbol = '';
  modes.chord.picked = null;
  const el = makeEl();
  modes.chord.content(el);
  const diagram = el.children[0].children[0].children[0]; // 开放按法图
  diagram.onclick(); // 点图 → 点亮(内部走 render,不报错即可)
  assert.strictEqual(modes.chord.picked, 0);
  assert.strictEqual(modes.chord.cellClass(5, 3), 'root picked'); // 5弦3品 C
  assert.strictEqual(modes.chord.cellClass(1, 0), 'hl picked'); // 1弦空弦 E
  assert.strictEqual(modes.chord.cellClass(6, 8), 'root'); // 6弦8品 C 不属于开放按法,不亮
  modes.chord.onCellClick(5, 3); // 点板上同一张图的位置 → 取消(互通)
  assert.strictEqual(modes.chord.picked, null);
});

// ---- 根音/类型按钮全量铺开,大字公式 ----
test('chord: 根音 12 按钮 + 类型 11 按钮,当前项高亮,公式独立一行', () => {
  state.mode = 'chord';
  modes.chord.root = 'C';
  modes.chord.symbol = '';
  const el = makeEl();
  modes.chord.questionEl(el);
  const wrap = el.children[0];
  assert.strictEqual(wrap.className, 'chord-picker');
  const [rootRow, typeRow, formula] = wrap.children;
  assert.strictEqual(rootRow.children[0].textContent, '根音');
  assert.strictEqual(rootRow.children.length, 13); // label + 12 个根音按钮
  assert.strictEqual(typeRow.children[0].textContent, '类型');
  assert.strictEqual(typeRow.children.length, 12); // label + 11 个类型按钮
  assert.ok(rootRow.children[1].className.includes('on'), '当前根音 C 应高亮');
  assert.ok(rootRow.children[1].className.includes('root'), '根音按钮应带 root 类(统一宽度)');
  assert.ok(typeRow.children[1].className.includes('on'), '当前类型大三应高亮');
  // 排序: 三和弦(大/小/增/减) → 五和弦 → 七和弦 → 挂二 → 挂四
  const typeLabels = typeRow.children.slice(1).map(b => b.innerHTML.replace(/<[^>]+>/g, ''));
  assert.deepStrictEqual(typeLabels, ['大三', '小三 m', '增三 aug', '减三 dim', '五和弦 5', '属七 7', '大七 maj7', '小七 m7', '半减七 m7♭5', '挂二 sus2', '挂四 sus4']);
  assert.strictEqual(formula.className, 'chord-formula');
  assert.ok(formula.innerHTML.includes('大三'));
  assert.ok(formula.innerHTML.includes('C E G'));
  // 点按钮切换根音/类型,点亮状态被清除
  modes.chord.picked = 0;
  rootRow.children[5].onclick(); // label=0, C=1 … E=5
  assert.strictEqual(modes.chord.root, 'E');
  assert.strictEqual(modes.chord.picked, null);
  typeRow.children[6].onclick(); // 属七 7
  assert.strictEqual(modes.chord.symbol, '7');
  modes.chord.root = 'C';
  modes.chord.symbol = '';
});

// ---- 调式和弦: 注册与渲染 ----
test('diatonic: 挂 theory 组,board=false,隐藏控制条', () => {
  assert.strictEqual(modes.diatonic.group, 'theory');
  assert.strictEqual(modes.diatonic.board, false);
  assert.strictEqual(modes.diatonic.controls, false);
});

test('diatonic: 12 调按钮 + 三/七和弦两表并排,点按钮换调', () => {
  state.mode = 'diatonic';
  state.key = 'C';
  const el = makeEl();
  modes.diatonic.content(el);
  const keyRow = el.children[0];
  assert.strictEqual(keyRow.children.length, 13); // label + 12 个调
  assert.ok(keyRow.children[1].className.includes(' on'), 'C 高亮');
  const cols = el.children[1];
  assert.strictEqual(cols.children.length, 2);
  const triads = cols.children[0].children[1];
  const sevenths = cols.children[1].children[1];
  assert.strictEqual(triads.children.length, 7);
  assert.strictEqual(sevenths.children.length, 7);
  const names = triads.children.map(r => (r.innerHTML.match(/<b>([^<]+)<\/b><span>/) || [])[1]);
  assert.deepStrictEqual(names, ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
  assert.ok(triads.children[6].innerHTML.includes('vii°'));
  assert.ok(triads.children[6].innerHTML.includes('B D F'));
  const names2 = sevenths.children.map(r => (r.innerHTML.match(/<b>([^<]+)<\/b><span>/) || [])[1]);
  assert.deepStrictEqual(names2, ['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7♭5']);
  // 点 G 按钮换调(label=0, C=1, ..., G=8)
  keyRow.children[8].onclick();
  assert.strictEqual(state.key, 'G');
  const el2 = makeEl();
  modes.diatonic.content(el2);
  const triads2 = el2.children[1].children[0].children[1];
  assert.ok(triads2.children[0].innerHTML.includes('>G</b>'));
  assert.ok(triads2.children[6].innerHTML.includes('F#dim'));
  state.key = 'C';
});

// ---- 和弦构成音: 出题、作答、完成统计 ----
test('ctone: 点齐构成音完成,点错/重复点处理', () => {
  state.mode = 'ctone';
  state.key = 'C';
  state.display = 'note';
  const m = modes.ctone;
  assert.strictEqual(m.group, 'quiz');
  m.start(() => 0); // rng 恒 0 → 必出 C 大三
  const q = state.question;
  assert.strictEqual(q.name, 'C');
  assert.deepStrictEqual([...q.remaining], ['C', 'E', 'G']);
  // 未完成时 answerPad 出提示/跳过两个按钮
  const pad0 = makeEl();
  m.answerPad(pad0);
  assert.strictEqual(pad0.children.length, 2);
  // 点错: 6弦1品 F
  m.onCellClick(6, 1);
  assert.strictEqual(m.firstTry, false);
  assert.strictEqual(q.remaining.length, 3);
  // 点对 C(5弦3品)
  m.onCellClick(5, 3);
  assert.deepStrictEqual([...q.remaining], ['E', 'G']);
  assert.strictEqual(m.cellClass(5, 3), 'correct');
  assert.strictEqual(m.label(5, 3), 'C');
  assert.strictEqual(m.label(6, 0), '');
  // 重复点 C(2弦1品): 不消耗、不记错
  m.onCellClick(2, 1);
  assert.deepStrictEqual([...q.remaining], ['E', 'G']);
  // 点齐 E(4弦2品) G(6弦3品) → 完成
  m.onCellClick(4, 2);
  m.onCellClick(6, 3);
  assert.ok(m.done);
  assert.strictEqual(state.stats.ctone.total, 1);
  assert.strictEqual(state.stats.ctone.correct, 0); // 点错过,非首试
  const pad = makeEl();
  m.answerPad(pad);
  assert.strictEqual(pad.children.length, 0); // 完成后无按钮
  state.stats.ctone = { total: 0, correct: 0, streak: 0, best: 0, timeSum: 0, timeN: 0 };
  state.mode = 'guess';
});

// ---- 模进练习: 分组高亮与推进 ----
test('seq: 挂 tools 组,三度模进分组高亮,推进/回退/钳位', () => {
  state.mode = 'seq';
  state.key = 'C';
  state.fretCount = 12;
  const m = modes.seq;
  m.scaleId = 'majorPent'; m.pos = 0; m.size = 3; m.idx = 0;
  assert.strictEqual(m.group, 'tools');
  assert.strictEqual(m.sequence().length, 12); // C 大调五声把位1: 每弦 2 音 × 6 弦
  assert.strictEqual(m.total(), 10);
  // 第1组: (6,0)(6,3)(5,0)
  assert.strictEqual(m.cellClass(6, 0), 'root');
  assert.strictEqual(m.cellClass(6, 3), 'root');
  assert.strictEqual(m.cellClass(5, 0), 'root');
  assert.strictEqual(m.cellClass(5, 3), 'hl');
  assert.strictEqual(m.cellClass(6, 5), '');
  assert.strictEqual(m.label(6, 0), '1');
  assert.strictEqual(m.label(5, 0), '3');
  m.go(1);
  assert.strictEqual(m.idx, 1);
  assert.strictEqual(m.label(6, 3), '1'); // 新组首音
  m.go(-1);
  assert.strictEqual(m.idx, 0);
  // 越界钳到最后一组
  m.idx = 99;
  assert.strictEqual(m.curGroup().length, 3);
  assert.strictEqual(m.idx, 9);
  // 四度模进: 12 音 4 一组 → 9 组
  m.size = 4; m.idx = 0;
  assert.strictEqual(m.total(), 9);
  m.scaleId = 'minorPent'; m.size = 3; m.idx = 0;
  state.mode = 'guess';
});

// ---- 五度圈: 环形 12 调 + 详情联动 ----
test('circle: 挂 theory 组,board=false,12 调环 + 大小调详情联动', () => {
  state.mode = 'circle';
  const m = modes.circle;
  assert.strictEqual(m.group, 'theory');
  assert.strictEqual(m.board, false);
  assert.strictEqual(m.controls, false);
  m.sel = 'C'; m.minor = false;
  const el = makeEl();
  m.content(el);
  // 左右结构: [圈列, 详情列] + 介绍
  const cols = el.children[0];
  const stage = cols.children[0].children[0];
  assert.strictEqual(stage.children.length, 25); // 12 大调 + 12 关系小调 + 中心字
  assert.strictEqual(stage.children[0].textContent, 'C');
  assert.strictEqual(stage.children[12].textContent, 'Am'); // 内圈首个 = C 的关系小调
  // 顺阶和弦金圈标注: sel=C → 外圈 F/C/G + 内圈 Dm/Am/Em 标 rel,其余 dim(C 自身为 on)
  assert.strictEqual(stage.children[0].className, 'c5-node on'); // C = I
  assert.ok(stage.children[1].className.includes('rel')); // G = V
  assert.ok(stage.children[11].className.includes('rel')); // F = IV
  assert.ok(stage.children[2].className.includes('dim')); // D 调外
  assert.ok(stage.children[12].className.includes('rel')); // Am = vi
  assert.ok(stage.children[13].className.includes('rel')); // Em = iii
  assert.ok(stage.children[23].className.includes('rel')); // Dm = ii
  assert.ok(stage.children[14].className.includes('dim')); // Bm 调外
  // 图例(详情列顺阶三和弦下方)
  const legend = cols.children[1].children[0].children[5];
  assert.strictEqual(legend.className, 'c5-legend');
  assert.ok(legend.innerHTML.includes('金圈'));
  assert.ok(legend.innerHTML.includes('C 大调'));
  // 点 G(外圈第 2 个)
  stage.children[1].onclick();
  assert.strictEqual(m.sel, 'G');
  assert.strictEqual(m.minor, false);
  const el2 = makeEl();
  m.content(el2);
  const detail = el2.children[0].children[1].children[0];
  assert.ok(detail.children[0].textContent.includes('G 大调'));
  assert.ok(detail.children[0].textContent.includes('1 个升号'));
  assert.ok(detail.children[0].textContent.includes('Em'));
  assert.ok(detail.children[1].textContent.includes('大调音阶'));
  // 音阶构成: 与和弦同款小按钮,G 大调的 F# 标 acc
  const scaleBox = detail.children[2];
  assert.strictEqual(scaleBox.children.length, 7);
  assert.ok(scaleBox.children[6].innerHTML.includes('F#'));
  assert.ok(scaleBox.children[6].className.includes('acc'));
  assert.ok(!scaleBox.children[0].className.includes('acc'));
  assert.ok(detail.children[3].textContent.includes('顺阶三和弦'));
  const chipRow = detail.children[4];
  assert.strictEqual(chipRow.children.length, 7);
  assert.ok(chipRow.children[0].innerHTML.includes('<span>I</span>')); // 罗马数字级数
  assert.ok(chipRow.children[0].innerHTML.includes('G'));
  assert.ok(chipRow.children[6].innerHTML.includes('<span>vii°</span>'));
  assert.ok(chipRow.children[6].innerHTML.includes('F#dim'));
  assert.strictEqual(detail.children.length, 6); // 标题 + 2 小标题 + 音阶 + 和弦 + 图例
  // 五度圈介绍
  const intro = el2.children[1];
  assert.strictEqual(intro.children[0].textContent, '五度圈是什么');
  assert.strictEqual(intro.children.length, 5); // 标题 + 4 段
  assert.ok(intro.children[2].innerHTML.includes('顺时针'));
  // 点内圈 Am → 小调详情
  const el3 = makeEl();
  m.sel = 'C'; m.minor = false;
  m.content(el3);
  el3.children[0].children[0].children[0].children[12].onclick(); // 内圈首个 = Am
  assert.strictEqual(m.minor, true);
  assert.strictEqual(m.sel, 'C');
  const el4 = makeEl();
  m.content(el4);
  const d2 = el4.children[0].children[1].children[0];
  assert.ok(d2.children[0].textContent.includes('A 小调'));
  assert.ok(d2.children[0].textContent.includes('关系大调 C'));
  assert.ok(d2.children[1].textContent.includes('自然小调音阶'));
  const sb2 = d2.children[2];
  assert.strictEqual(sb2.children.length, 7);
  assert.ok(sb2.children[2].innerHTML.includes('♭3'));
  assert.ok(sb2.children[2].innerHTML.includes('C'));
  const chips2 = d2.children[4];
  assert.strictEqual(chips2.children.length, 7);
  assert.ok(chips2.children[0].innerHTML.includes('<span>i</span>'));
  assert.ok(chips2.children[0].innerHTML.includes('Am'));
  assert.ok(chips2.children[1].innerHTML.includes('<span>ii°</span>'));
  assert.ok(chips2.children[6].innerHTML.includes('<span>VII</span>'));
  assert.ok(chips2.children[6].innerHTML.includes('G'));
  // 小调视角: 金圈位置不变(同一组顺阶和弦),on 移到内圈 Am,C 变 rel
  const st4 = el4.children[0].children[0].children[0];
  assert.ok(st4.children[12].className.includes('on'));
  assert.ok(st4.children[0].className.includes('rel'));
  assert.ok(st4.children[1].className.includes('rel'));
  assert.ok(d2.children[5].innerHTML.includes('A 小调')); // 图例跟进详情列
  m.minor = false; m.sel = 'C';
  // 视角开关: 默认固定;轮转模式下选中调转到正上方
  const el5 = makeEl();
  m.content(el5);
  const viewRow = el5.children[0].children[0].children[1];
  assert.strictEqual(viewRow.children.length, 2);
  assert.ok(viewRow.children[0].className.includes('on')); // 固定
  assert.ok(!viewRow.children[1].className.includes('on'));
  viewRow.children[1].onclick(); // 切轮转
  assert.strictEqual(m.rotate, true);
  const el6 = makeEl();
  m.content(el6);
  const vr6 = el6.children[0].children[0].children[1];
  assert.ok(vr6.children[1].className.includes('on'));
  const st6 = el6.children[0].children[0].children[0];
  assert.ok(st6.children[0].style.transform.startsWith('rotate(0deg)')); // C 在顶部
  assert.ok(st6.children[1].style.transform.startsWith('rotate(30deg)')); // selIdx=0 时圈不转
  st6.children[1].onclick(); // 选 G → 整个圈转, G 到正上方
  const el7 = makeEl();
  m.content(el7);
  const st7 = el7.children[0].children[0].children[0];
  assert.ok(st7.children[1].style.transform.startsWith('rotate(0deg)')); // 外圈 G
  assert.ok(st7.children[0].style.transform.startsWith('rotate(-30deg)')); // C 让位
  assert.ok(st7.children[13].style.transform.startsWith('rotate(0deg)')); // 内圈 Em 跟随
  assert.ok(st7.children[12].style.transform.startsWith('rotate(-30deg)'));
  m.rotate = false; m.sel = 'C';
  state.key = 'C';
  state.mode = 'guess';
});

// ---- 十二小节布鲁斯: 注册、选调、网格、播放 ----
test('blues: 挂 theory 组,12 小节网格 + 布鲁斯音阶 + 整曲播放', () => {
  state.mode = 'blues';
  const m = modes.blues;
  assert.strictEqual(m.group, 'theory');
  assert.strictEqual(m.board, false);
  assert.strictEqual(m.controls, false);
  m.key = 'A'; m.stopPlay();
  const el = makeEl();
  m.content(el);
  // 工具行: 选调 + 播放键同一行
  const toolbar = el.children[0];
  const keyRow = toolbar.children[0];
  assert.strictEqual(keyRow.children.length, 13);
  assert.ok(keyRow.children[10].className.includes('on')); // A
  assert.ok(!keyRow.children[5].className.includes('on')); // E
  assert.strictEqual(toolbar.children[1].textContent, '▶ 播放整曲');
  // 12 小节网格: 底色分级(I7 白/IV7 米/V7 金) + 乐句分隔
  const grid = el.children[1];
  assert.strictEqual(grid.children.length, 12);
  assert.ok(grid.children[0].innerHTML.includes('1 · I7'));
  assert.ok(grid.children[0].innerHTML.includes('A7'));
  assert.ok(grid.children[1].innerHTML.includes('D7'));
  assert.ok(grid.children[8].innerHTML.includes('E7'));
  assert.ok(!grid.children[0].className.includes('d4') && !grid.children[0].className.includes('d5')); // I7 白底
  assert.ok(grid.children[1].className.includes('d4')); // IV7 米底
  assert.ok(grid.children[8].className.includes('d5')); // V7 金底
  assert.ok(grid.children[3].className.includes('ph')); // 第 4 小节后乐句分隔
  assert.ok(grid.children[7].className.includes('ph'));
  assert.ok(!grid.children[4].className.includes('ph'));
  // 底色图例
  assert.strictEqual(el.children[2].className, 'bl-legend');
  assert.ok(el.children[2].innerHTML.includes('回转'));
  // 即兴音阶: 标签 + 6 音同一行
  const scRow = el.children[3];
  assert.ok(scRow.children[0].textContent.includes('布鲁斯音阶'));
  assert.deepStrictEqual(scRow.children.slice(1).map(c => c.textContent), ['A', 'C', 'D', 'D#', 'E', 'G']);
  // 介绍
  assert.strictEqual(el.children[4].children[0].textContent, '十二小节布鲁斯是什么');
  // 换 E 调: 网格第 1 小节变 E7
  keyRow.children[5].onclick();
  assert.strictEqual(m.key, 'E');
  const el2 = makeEl();
  m.content(el2);
  assert.ok(el2.children[1].children[0].innerHTML.includes('E7'));
  assert.deepStrictEqual(el2.children[3].children.slice(1).map(c => c.textContent), ['E', 'G', 'A', 'A#', 'B', 'D']);
  // 整曲播放: 12 个定时器,停止后清空
  m.playAll();
  assert.strictEqual(m.playing, true);
  assert.strictEqual(m.timers.length, 12);
  m.stopPlay();
  assert.strictEqual(m.playing, false);
  assert.strictEqual(m.timers.length, 0);
  assert.strictEqual(m.playIdx, -1);
  m.key = 'A';
  state.mode = 'guess';
});

// ---- 音阶指型: 注册、选择器、高亮与把位过滤 ----
test('scale: 挂 tools 组,音阶/把位按钮,把位窗口过滤高亮', () => {
  state.mode = 'scale';
  state.key = 'C';
  modes.scale.scaleId = 'major';
  modes.scale.pos = -1;
  assert.strictEqual(modes.scale.group, 'tools');
  assert.notStrictEqual(modes.scale.board, false);
  const el = makeEl();
  modes.scale.questionEl(el);
  const wrap = el.children[0];
  const [scaleRow, posRow, formula] = wrap.children;
  assert.strictEqual(scaleRow.children.length, 6); // label + 5 种音阶
  assert.strictEqual(posRow.children.length, 9); // label + 全板 + 7 把位
  assert.ok(formula.innerHTML.includes('自然大调'));
  assert.ok(formula.innerHTML.includes('C D E F G A B'));
  // 全板高亮: C 根音深色,E 构成音高亮,F# 不显示
  assert.strictEqual(modes.scale.cellClass(6, 8), 'root');
  assert.strictEqual(modes.scale.cellClass(6, 0), 'hl');
  assert.strictEqual(modes.scale.cellClass(6, 2), '');
  // 把位1 = 6弦0品起窗口 0-4: 窗口外不高亮
  modes.scale.pos = 0;
  assert.strictEqual(modes.scale.cellClass(6, 8), '');
  assert.strictEqual(modes.scale.cellClass(6, 3), 'hl');
  // 切音阶重置为全板
  modes.scale.pos = 1;
  scaleRow.children[4].onclick(); // 小调五声
  assert.strictEqual(modes.scale.scaleId, 'minorPent');
  assert.strictEqual(modes.scale.pos, -1);
  modes.scale.scaleId = 'major';
});

test('对照表点音后显示位置、音名和随调变化的级数', () => {
  state.mode = 'reference';
  state.key = 'C';
  modes.reference.start();
  modes.reference.onCellClick(2, 5);
  assert.ok(modes.reference.questionHTML().includes('2 弦 · 5 品'));
  assert.ok(modes.reference.questionHTML().includes('E'));
  assert.ok(modes.reference.questionHTML().includes('3 级'));
  assert.ok(modes.reference.cellClass(2, 5));
  state.key = 'G';
  assert.ok(modes.reference.questionHTML().includes('6 级'));
});

test('从指板进入找音，重听保持题目和已找到的位置', () => {
  state.mode = 'reference';
  sandbox.render();
  byId('practice-action').onclick();
  assert.strictEqual(state.mode, 'find');
  const question = state.question;
  assert.ok(question);
  const played = [];
  const original = sandbox.playNote;
  try {
    sandbox.playNote = (s, f) => played.push([s, f]);
    byId('practice-action').onclick();
    assert.deepStrictEqual(played, [[question.targets[0].string, question.targets[0].fret]]);
    assert.strictEqual(state.question, question);
    assert.strictEqual(modes.find.found.length, 0);
  } finally { sandbox.playNote = original; }
});

console.log(`\n${passed} smoke tests passed`);
