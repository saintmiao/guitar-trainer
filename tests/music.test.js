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

console.log(`\n${passed} tests passed`);
