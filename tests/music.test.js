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

test('rng 注入: 确定性出题', () => {
  const filters = { pool: 'natural', strings: [1, 2, 3, 4, 5, 6], fretMin: 0, fretMax: 12 };
  // rng 恒 0: 猜音取第一个候选
  const g0 = Music.generateGuessNote(filters, () => 0);
  assert.deepStrictEqual(g0, Music.candidatePositions(filters)[0]);
  // rng 恒 0.9999: 找位置取最后一个音、目标弦数拉满
  const f1 = Music.generateFindNote(filters, () => 0.9999);
  const lastNote = [...new Set(Music.candidatePositions(filters).map(c => c.note))].pop();
  assert.strictEqual(f1.note, lastNote);
  const stringsWithNote = [...new Set(f1.allPositions.map(p => p.string))];
  assert.strictEqual(f1.targetStrings.length, stringsWithNote.length);
  // 同一 rng 序列重复调用结果一致
  const seq = () => { const vals = [0.3, 0.7, 0.1, 0.9, 0.5, 0.2]; let i = 0; return () => vals[i++ % vals.length]; };
  assert.deepStrictEqual(Music.generateFindNote(filters, seq()), Music.generateFindNote(filters, seq()));
});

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
  assert.deepStrictEqual(Music.chordNotes('C', 'aug'), ['C', 'E', 'G#']);
  assert.deepStrictEqual(Music.chordNotes('B', 'm7♭5'), ['B', 'D', 'F', 'A']);
  assert.deepStrictEqual(Music.chordNotes('C', 'sus2'), ['C', 'D', 'G']);
});

test('chordNotes: 非法输入返回 null', () => {
  assert.strictEqual(Music.chordNotes('H', ''), null);
  assert.strictEqual(Music.chordNotes('C', 'x9'), null);
});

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
    // 除纯五度外构成音必须齐全(减五/增五是和弦性质音,不可省)
    const p5 = t.intervals.includes(7) ? Music.chordNotes(root, '5')[1] : null;
    for (const n of tones) {
      if (n === p5) continue;
      assert.ok(sounded.includes(n), name + ' 缺构成音 ' + n);
    }
  }
});

test('BARRE_SHAPES: base=1 时发音 ⊆ 构成音且含根音', () => {
  // base1 根音:E型=6弦1品 F,A型=5弦1品 A#,C型=5弦4品 C#,G型=6弦4品 G#,D型=4弦1品 D#
  const roots = { E: 'F', A: 'A#', C: 'C#', G: 'G#', D: 'D#' };
  for (const [form, bySymbol] of Object.entries(Music.BARRE_SHAPES)) {
    for (const [symbol, shape] of Object.entries(bySymbol)) {
      const tones = Music.chordNotes(roots[form], symbol);
      const sounded = shapeNotes(shape.rel); // base=1 时绝对品=相对品
      for (const n of sounded) assert.ok(tones.includes(n), form + '/' + symbol + ' 出现构成音外音 ' + n);
      assert.ok(sounded.includes(roots[form]), form + '/' + symbol + ' 缺根音');
      const t = Music.CHORD_TYPES.find(t => t.symbol === symbol);
      const p5 = t.intervals.includes(7) ? Music.chordNotes(roots[form], '5')[1] : null;
      for (const n of tones) {
        if (n === p5) continue;
        assert.ok(sounded.includes(n), form + '/' + symbol + ' 缺构成音 ' + n);
      }
    }
  }
});

test('chordShape: 手工表 / 横按平移 / 回退', () => {
  assert.deepStrictEqual(Music.chordShape('C', '').frets, Music.CHORD_SHAPES['C'].frets);
  const fsharp = Music.chordShape('F#', '');
  assert.strictEqual(fsharp.base, 2); // F# 在 6弦2品 → E型 base2
  assert.deepStrictEqual(fsharp.frets, [2, 4, 4, 3, 2, 2]);
  assert.deepStrictEqual(Music.chordShape('D', 'm7').frets, Music.CHORD_SHAPES['Dm7'].frets);
  assert.strictEqual(Music.chordShape('H', ''), null); // 非法根音 → 回退
  const csharpm = Music.chordShape('C#', 'm');
  assert.strictEqual(csharpm.base, 4); // C# 在 6弦9品(E型)/5弦4品(A型),取较低把位 → A型 base4
  assert.deepStrictEqual(csharpm.frets, ['x', 4, 6, 6, 5, 4]);
});

test('chordShapes: 多按法、标注、去重、排序', () => {
  const c = Music.chordShapes('C', ''); // 12品内: 开放 + A3 + G5 + E8(C型12fr/D型10fr 超出)
  assert.deepStrictEqual(c.map(s => s.tag), ['开放按法', 'A 型·3fr', 'G 型·5fr', 'E 型·8fr']);
  assert.deepStrictEqual(c[1].frets, ['x', 3, 5, 5, 5, 3]);
  assert.deepStrictEqual(c[2].frets, [8, 7, 5, 5, 5, 8]); // G 型
  assert.deepStrictEqual(c[3].frets, [8, 10, 10, 9, 8, 8]);
  const f = Music.chordShapes('F', ''); // E型1品与开放图重复被去掉
  assert.deepStrictEqual(f.map(s => s.tag), ['开放按法', 'D 型·3fr', 'C 型·5fr', 'A 型·8fr']);
  assert.deepStrictEqual(f[1].frets, ['x', 'x', 3, 5, 6, 5]); // D 型
  const g5 = Music.chordShapes('G', '5'); // E型3品与手工表 G5 重复被去掉,剩 D/A 型
  assert.deepStrictEqual(g5.map(s => s.tag), ['3 品把位', 'D 型·5fr', 'A 型·10fr']);
  assert.deepStrictEqual(g5[1].frets, ['x', 'x', 5, 7, 8, 'x']);
  const cmaj7 = Music.chordShapes('C', 'maj7'); // 12品内: 开放 + A3 + G5 + E8 + D10
  assert.deepStrictEqual(cmaj7.map(s => s.tag), ['开放按法', 'A 型·3fr', 'G 型·5fr', 'E 型·8fr', 'D 型·10fr']);
  const cmaj7_15 = Music.chordShapes('C', 'maj7', 15); // C 型 12fr 进来
  assert.strictEqual(cmaj7_15.length, 6);
  assert.strictEqual(cmaj7_15[5].tag, 'C 型·12fr');
  const caug = Music.chordShapes('C', 'aug'); // 12品内: A3 + E8(D 型 10fr 最高 13 品超出)
  assert.deepStrictEqual(caug.map(s => s.tag), ['A 型·3fr', 'E 型·8fr']);
  const cdim = Music.chordShapes('C', 'dim');
  assert.deepStrictEqual(cdim.map(s => s.tag), ['A 型·3fr', 'E 型·8fr']);
  assert.deepStrictEqual(Music.chordShapes('H', ''), []); // 非法根音
});

test('chordShapes: 11 种类型对任意根音都至少有一张按法图', () => {
  for (const t of Music.CHORD_TYPES) {
    assert.ok(Music.chordShapes('C', t.symbol).length >= 1, 'C' + t.symbol + ' 无按法');
    assert.ok(Music.chordShapes('F#', t.symbol).length >= 1, 'F#' + t.symbol + ' 无按法');
  }
});

test('chordShapes: maxFret 控制高把位,24品出八度阶梯', () => {
  const c12 = Music.chordShapes('C', '', 12);
  assert.ok(c12.every(s => Math.max(...s.frets.filter(v => typeof v === 'number')) <= 12));
  const c24 = Music.chordShapes('C', '', 24);
  assert.deepStrictEqual(c24.map(s => s.tag), [
    '开放按法', 'A 型·3fr', 'G 型·5fr', 'E 型·8fr', 'D 型·10fr',
    'C 型·12fr', 'A 型·15fr', 'G 型·17fr', 'E 型·20fr',
  ]);
  const c15 = Music.chordShapes('C', '', 15); // C 型 12fr(最高15品)刚好进来
  assert.deepStrictEqual(c15.map(s => s.tag), ['开放按法', 'A 型·3fr', 'G 型·5fr', 'E 型·8fr', 'D 型·10fr', 'C 型·12fr']);
});

// 和弦图只画 4 品窗口:所有按品(非空弦)相对 base 必须落在 1~4
test('按法窗口: 所有按品相对 base 落在 1~4', () => {
  const fits = (frets, base, name) => {
    for (const v of frets) {
      if (typeof v !== 'number' || v === 0) continue;
      const rel = v - base + 1;
      assert.ok(rel >= 1 && rel <= 4, name + ' 第' + v + '品超出窗口(base=' + base + ')');
    }
  };
  for (const [name, shape] of Object.entries(Music.CHORD_SHAPES)) fits(shape.frets, shape.base, name);
  for (const [form, bySymbol] of Object.entries(Music.BARRE_SHAPES)) {
    for (const [symbol, shape] of Object.entries(bySymbol)) fits(shape.rel, 1, form + '/' + symbol);
  }
});

test('diatonicChords: C 大调顺阶三和弦', () => {
  const d = Music.diatonicChords('C');
  assert.deepStrictEqual(d.map(c => c.name), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
  assert.deepStrictEqual(d.map(c => c.degree), ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
  assert.deepStrictEqual(d.map(c => c.num), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepStrictEqual(d[1].notes, ['D', 'F', 'A']);
  assert.deepStrictEqual(d[6].notes, ['B', 'D', 'F']);
});

test('diatonicChords: 七和弦与其他调', () => {
  const g7 = Music.diatonicChords('G', true);
  assert.deepStrictEqual(g7.map(c => c.name), ['Gmaj7', 'Am7', 'Bm7', 'Cmaj7', 'D7', 'Em7', 'F#m7♭5']);
  const e = Music.diatonicChords('E'); // 验证跨八度回绕
  assert.deepStrictEqual(e.map(c => c.root), ['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#']);
  assert.strictEqual(Music.diatonicChords('H'), null);
});

test('scaleNotes: 各音阶构成音', () => {
  assert.deepStrictEqual(Music.scaleNotes('C', 'major'), ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
  assert.deepStrictEqual(Music.scaleNotes('A', 'minor'), ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  assert.deepStrictEqual(Music.scaleNotes('A', 'minorPent'), ['A', 'C', 'D', 'E', 'G']);
  assert.deepStrictEqual(Music.scaleNotes('C', 'majorPent'), ['C', 'D', 'E', 'G', 'A']);
  assert.deepStrictEqual(Music.scaleNotes('E', 'blues'), ['E', 'G', 'A', 'A#', 'B', 'D']);
  assert.strictEqual(Music.scaleNotes('H', 'major'), null);
  assert.strictEqual(Music.scaleNotes('C', 'x'), null);
});

test('scalePositions: 把位窗口按 6 弦起始品编号', () => {
  const c = Music.scalePositions('C', 'major', 12);
  assert.strictEqual(c.length, 7);
  assert.deepStrictEqual(c.map(p => p.start), [0, 1, 3, 5, 7, 8, 10]);
  assert.deepStrictEqual(c.map(p => p.startNote), ['E', 'F', 'G', 'A', 'B', 'C', 'D']);
  assert.deepStrictEqual(c[0], { index: 1, start: 0, end: 4, startNote: 'E' });
  assert.strictEqual(c[6].end, 12); // 起始 10 品,窗口钳到品数
  const am = Music.scalePositions('A', 'minorPent', 12); // 五声 5 个把位
  assert.deepStrictEqual(am.map(p => p.start), [0, 3, 5, 8, 10]);
  const e = Music.scalePositions('E', 'blues', 12); // 布鲁斯 6 个把位
  assert.strictEqual(e.length, 6);
  assert.strictEqual(Music.scalePositions('H', 'major'), null);
});

test('scaleSequence: 把位窗口内 6弦→1弦取音', () => {
  const pos = Music.scalePositions('C', 'majorPent', 12)[0]; // 把位1: 0~4品
  const seq = Music.scaleSequence('C', 'majorPent', pos);
  assert.deepStrictEqual(seq.map(p => [p.string, p.fret]), [
    [6, 0], [6, 3], [5, 0], [5, 3], [4, 0], [4, 2],
    [3, 0], [3, 2], [2, 1], [2, 3], [1, 0], [1, 3],
  ]);
  assert.ok(seq.every(p => Music.scaleNotes('C', 'majorPent').includes(p.note)));
  assert.strictEqual(seq[0].note, 'E');
  assert.strictEqual(Music.scaleSequence('H', 'major', pos), null);
  assert.strictEqual(Music.scaleSequence('C', 'major', null), null);
});

test('generateChordQuiz: 结构与 rng 确定性', () => {
  const q0 = Music.generateChordQuiz(() => 0);
  assert.deepStrictEqual(q0, { root: 'C', symbol: '', name: 'C', notes: ['C', 'E', 'G'] });
  for (let i = 0; i < 50; i++) {
    const q = Music.generateChordQuiz();
    assert.ok(Music.NOTE_NAMES.includes(q.root));
    assert.ok(Music.CHORD_TYPES.some(t => t.symbol === q.symbol));
    assert.deepStrictEqual(q.notes, Music.chordNotes(q.root, q.symbol));
    assert.strictEqual(q.name, q.root + q.symbol);
  }
});

test('五度圈: 顺序每步 +7 半音,调号与关系小调', () => {
  assert.strictEqual(Music.CIRCLE_FIFTHS.length, 12);
  for (let i = 0; i < 12; i++) {
    const cur = Music.noteIndex(Music.CIRCLE_FIFTHS[i]);
    const nxt = Music.noteIndex(Music.CIRCLE_FIFTHS[(i + 1) % 12]);
    assert.strictEqual((nxt - cur + 12) % 12, 7, Music.CIRCLE_FIFTHS[i] + ' → 应为纯五度');
  }
  assert.strictEqual(Music.KEY_SIGNATURES['C'], 0);
  assert.strictEqual(Music.KEY_SIGNATURES['G'], 1);
  assert.strictEqual(Music.KEY_SIGNATURES['F#'], 6);
  assert.strictEqual(Music.KEY_SIGNATURES['F'], -1);
  assert.strictEqual(Music.KEY_SIGNATURES['G#'], -4); // 按 A♭
  assert.strictEqual(Music.relativeMinor('C'), 'Am');
  assert.strictEqual(Music.relativeMinor('G'), 'Em');
  assert.strictEqual(Music.relativeMinor('F'), 'Dm');
  assert.strictEqual(Music.relativeMinor('H'), null);
  assert.strictEqual(Music.KEY_ALIAS['C#'], 'D♭');
});

test('关系大调与小调顺阶三和弦', () => {
  assert.strictEqual(Music.relativeMajor('A'), 'C');
  assert.strictEqual(Music.relativeMajor('E'), 'G');
  assert.strictEqual(Music.relativeMajor('D'), 'F');
  assert.strictEqual(Music.relativeMajor('H'), null);
  const a = Music.minorDiatonicChords('A');
  assert.deepStrictEqual(a.map(c => c.name), ['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G']);
  assert.deepStrictEqual(a.map(c => c.degree), ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']);
  assert.deepStrictEqual(a[1].notes, ['B', 'D', 'F']);
  // 与关系大调同一份和弦,只是从 vi 开始重新编号
  const cMaj = Music.diatonicChords('C').map(c => c.name);
  assert.deepStrictEqual(a.map(c => c.name), cMaj.slice(5).concat(cMaj.slice(0, 5)));
  assert.strictEqual(Music.minorDiatonicChords('H'), null);
});

test('bluesChords: 十二小节布鲁斯进行', () => {
  const a = Music.bluesChords('A');
  assert.strictEqual(a.length, 12);
  assert.deepStrictEqual(a.map(c => c.name), ['A7', 'D7', 'A7', 'A7', 'D7', 'D7', 'A7', 'A7', 'E7', 'D7', 'A7', 'E7']);
  assert.deepStrictEqual(a.map(c => c.degree), ['I7', 'IV7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7']);
  assert.deepStrictEqual(a.map(c => c.bar), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepStrictEqual(a[0].notes, ['A', 'C#', 'E', 'G']); // A7 构成音
  const c = Music.bluesChords('C');
  assert.deepStrictEqual([...new Set(c.map(x => x.root))], ['C', 'F', 'G']);
  assert.strictEqual(Music.bluesChords('H'), null);
});

console.log(`\n${passed} tests passed`);
