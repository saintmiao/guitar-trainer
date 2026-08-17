const Music = (() => {
  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  // stringNo: 1 = 高E(最细), 6 = 低E(最粗)
  const STRING_OPEN_NOTE = [null, 'E', 'B', 'G', 'D', 'A', 'E'];
  const STRING_OPEN_MIDI = [null, 64, 59, 55, 50, 45, 40];
  const NATURAL_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const KEYS = NOTE_NAMES.slice();
  const DEGREE_LABELS = ['1', '#1', '2', '#2', '3', '4', '#4', '5', '#5', '6', '#6', '7'];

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

  function degreeLabel(noteName, key) {
    const diff = (noteIndex(noteName) - noteIndex(key) + 120) % 12;
    return DEGREE_LABELS[diff];
  }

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
    'G5':     { frets: [3, 5, 5, 'x', 'x', 'x'], fingers: [1, 3, 4, null, null, null], base: 3 },
    'C5':     { frets: ['x', 3, 5, 5, 'x', 'x'], fingers: [null, 1, 3, 4, null, null], base: 3 },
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

  // 返回所有可用按法(最多3个:手工表 + E型横按 + A型横按),每个带 tag 标注;无按法返回 []
  function chordShapes(root, symbol) {
    if (!NOTE_NAMES.includes(root)) return [];
    const out = [];
    const curated = CHORD_SHAPES[root + symbol];
    if (curated) {
      out.push({ frets: curated.frets, fingers: curated.fingers, base: curated.base, tag: curated.base === 1 ? '开放按法' : curated.base + ' 品把位' });
    }
    if (['', 'm', '7', 'm7'].includes(symbol)) {
      const bases = { E: (noteIndex(root) - noteIndex('E') + 12) % 12, A: (noteIndex(root) - noteIndex('A') + 12) % 12 };
      for (const form of ['E', 'A']) {
        const base = bases[form];
        if (base < 1 || base > 12) continue;
        const shape = BARRE_SHAPES[form][symbol];
        const frets = shape.rel.map(v => v === 'x' ? 'x' : v + base - 1);
        if (out.some(s => s.frets.every((v, i) => v === frets[i]))) continue; // 与已有按法重复(如 F 开放图 = E型1品)
        out.push({ frets, fingers: shape.fingers, base, tag: form + ' 型横按·' + base + 'fr' });
      }
    }
    out.sort((x, y) => x.base - y.base);
    return out;
  }

  function chordShape(root, symbol) {
    return chordShapes(root, symbol)[0] || null;
  }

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
    const shuffled = stringsWithNote.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const targetStrings = shuffled.slice(0, count).sort((a, b) => b - a);
    const targets = allPositions.filter(p => targetStrings.includes(p.string));
    return { note, targetStrings, targets, allPositions };
  }

  return { NOTE_NAMES, NATURAL_NOTES, KEYS, STRING_OPEN_NOTE, noteIndex, pitchName, midiNote, frequency, degreeLabel, CHORD_TYPES, chordNotes, CHORD_SHAPES, BARRE_SHAPES, chordShape, chordShapes, candidatePositions, generateGuessNote, generateFindNote };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Music;
