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

console.log(`\n${passed} tests passed`);
