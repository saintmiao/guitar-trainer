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
    { symbol: 'aug', name: '增三', intervals: [0, 4, 8] },
    { symbol: 'dim', name: '减三', intervals: [0, 3, 6] },
    { symbol: '5', name: '五和弦', intervals: [0, 7] },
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
  // E/A 型根音分别在 6/5 弦 rel1;C/G 型根音在 5/6 弦 rel4;D 型根音在 4 弦 rel1
  const BARRE_SHAPES = {
    E: {
      '':   { rel: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1] },
      'm':  { rel: [1, 3, 3, 1, 1, 1], fingers: [1, 3, 4, 1, 1, 1] },
      '7':  { rel: [1, 3, 1, 2, 1, 1], fingers: [1, 3, 1, 2, 1, 1] },
      'm7': { rel: [1, 3, 1, 1, 1, 1], fingers: [1, 3, 1, 1, 1, 1] },
      'maj7': { rel: [1, 3, 2, 2, 1, 1], fingers: [1, 4, 3, 2, 1, 1] },
      'aug': { rel: [1, 4, 3, 2, 'x', 1], fingers: [1, 4, 3, 2, null, 1] },
      'dim': { rel: [1, 2, 3, 1, 'x', 1], fingers: [1, 2, 3, 1, null, 1] },
      '5':  { rel: [1, 3, 3, 'x', 'x', 'x'], fingers: [1, 3, 4, null, null, null] },
      'sus4': { rel: [1, 3, 3, 3, 1, 1], fingers: [1, 2, 3, 4, 1, 1] },
      'm7♭5': { rel: [1, 2, 3, 1, 4, 1], fingers: [1, 2, 3, 1, 4, 1] },
    },
    A: {
      '':   { rel: ['x', 1, 3, 3, 3, 1], fingers: [null, 1, 3, 3, 3, 1] },
      'm':  { rel: ['x', 1, 3, 3, 2, 1], fingers: [null, 1, 3, 4, 2, 1] },
      '7':  { rel: ['x', 1, 3, 1, 3, 1], fingers: [null, 1, 3, 1, 2, 1] },
      'm7': { rel: ['x', 1, 3, 1, 2, 1], fingers: [null, 1, 3, 1, 2, 1] },
      'maj7': { rel: ['x', 1, 3, 2, 3, 1], fingers: [null, 1, 3, 2, 4, 1] },
      'aug': { rel: ['x', 1, 4, 3, 3, 'x'], fingers: [null, 1, 4, 3, 2, null] },
      'dim': { rel: ['x', 1, 2, 3, 2, 'x'], fingers: [null, 1, 2, 3, 4, null] },
      '5':  { rel: ['x', 1, 3, 3, 'x', 'x'], fingers: [null, 1, 3, 4, null, null] },
      'sus2': { rel: ['x', 1, 3, 3, 1, 1], fingers: [null, 1, 3, 4, 1, 1] },
      'sus4': { rel: ['x', 1, 3, 3, 4, 1], fingers: [null, 1, 2, 3, 4, 1] },
    },
    C: {
      '':   { rel: ['x', 4, 3, 1, 2, 1], fingers: [null, 4, 3, 1, 2, 1] },
      '7':  { rel: ['x', 4, 3, 4, 2, 'x'], fingers: [null, 3, 2, 4, 1, null] },
      'maj7': { rel: ['x', 4, 3, 1, 1, 1], fingers: [null, 4, 3, 1, 1, 1] },
    },
    G: {
      '':   { rel: [4, 3, 1, 1, 1, 4], fingers: [3, 2, 1, 1, 1, 4] },
      '7':  { rel: [4, 3, 1, 1, 1, 2], fingers: [3, 2, 1, 1, 1, 4] },
      'maj7': { rel: [4, 3, 1, 1, 1, 3], fingers: [3, 2, 1, 1, 1, 4] },
    },
    D: {
      '':   { rel: ['x', 'x', 1, 3, 4, 3], fingers: [null, null, 1, 2, 4, 3] },
      'm':  { rel: ['x', 'x', 1, 3, 4, 2], fingers: [null, null, 1, 2, 4, 3] },
      '7':  { rel: ['x', 'x', 1, 3, 2, 3], fingers: [null, null, 1, 3, 2, 4] },
      'm7': { rel: ['x', 'x', 1, 3, 2, 2], fingers: [null, null, 1, 3, 2, 2] },
      'maj7': { rel: ['x', 'x', 1, 3, 3, 3], fingers: [null, null, 1, 2, 3, 4] },
      'aug': { rel: ['x', 'x', 1, 4, 4, 3], fingers: [null, null, 1, 3, 4, 2] },
      'dim': { rel: ['x', 'x', 1, 2, 4, 2], fingers: [null, null, 1, 2, 4, 3] },
      '5':  { rel: ['x', 'x', 1, 3, 4, 'x'], fingers: [null, null, 1, 3, 4, null] },
      'sus2': { rel: ['x', 'x', 1, 3, 4, 1], fingers: [null, null, 1, 2, 4, 1] },
      'sus4': { rel: ['x', 'x', 1, 3, 4, 4], fingers: [null, null, 1, 2, 3, 4] },
      'm7♭5': { rel: ['x', 'x', 1, 2, 2, 2], fingers: [null, null, 1, 2, 3, 4] },
    },
  };

  // 各指型根音所在弦与相对品位偏移:base = 根音在该弦的绝对品位(0~11) - relOffset
  const FORM_ROOT = {
    E: { string: 6, relOffset: 0 },
    A: { string: 5, relOffset: 0 },
    C: { string: 5, relOffset: 3 },
    G: { string: 6, relOffset: 3 },
    D: { string: 4, relOffset: 0 },
  };

  function maxAbsFret(frets) {
    return Math.max(...frets.filter(v => typeof v === 'number'));
  }

  // 返回所有可用按法(手工表 + 各指型及其 +12 品八度把位),每个带 tag 标注;无按法返回 []
  // maxFret: 只保留最高按品不超过 maxFret 的按法(默认 12,以低把位为主;品数调大后高把位自动出现)
  function chordShapes(root, symbol, maxFret = 12) {
    if (!NOTE_NAMES.includes(root)) return [];
    const out = [];
    const curated = CHORD_SHAPES[root + symbol];
    if (curated && maxAbsFret(curated.frets) <= maxFret) {
      out.push({ frets: curated.frets, fingers: curated.fingers, base: curated.base, tag: curated.base === 1 ? '开放按法' : curated.base + ' 品把位' });
    }
    for (const [form, info] of Object.entries(FORM_ROOT)) {
      const shape = BARRE_SHAPES[form][symbol];
      if (!shape) continue;
      const rootFret = (noteIndex(root) - noteIndex(STRING_OPEN_NOTE[info.string]) + 12) % 12;
      const base0 = rootFret - info.relOffset;
      for (const base of [base0, base0 + 12, base0 + 24]) {
        if (base < 1) continue;
        const frets = shape.rel.map(v => v === 'x' ? 'x' : v + base - 1);
        if (maxAbsFret(frets) > maxFret) continue;
        if (out.some(s => s.frets.every((v, i) => v === frets[i]))) continue; // 与已有按法重复(如 F 开放图 = E型1品)
        out.push({ frets, fingers: shape.fingers, base, tag: form + ' 型·' + base + 'fr' });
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

  // 随机出一个和弦题: {root, symbol, name, notes}
  function generateChordQuiz(rng = Math.random) {
    const root = NOTE_NAMES[Math.floor(rng() * NOTE_NAMES.length)];
    const type = CHORD_TYPES[Math.floor(rng() * CHORD_TYPES.length)];
    return { root, symbol: type.symbol, name: root + type.symbol, notes: chordNotes(root, type.symbol) };
  }

  // 大调顺阶和弦:根音沿自然大调音阶,性质按 I ii iii IV V vi vii°
  const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
  const DIATONIC = {
    triad: [
      { degree: 'I', symbol: '' }, { degree: 'ii', symbol: 'm' }, { degree: 'iii', symbol: 'm' },
      { degree: 'IV', symbol: '' }, { degree: 'V', symbol: '' }, { degree: 'vi', symbol: 'm' },
      { degree: 'vii°', symbol: 'dim' },
    ],
    seventh: [
      { degree: 'Imaj7', symbol: 'maj7' }, { degree: 'iim7', symbol: 'm7' }, { degree: 'iiim7', symbol: 'm7' },
      { degree: 'IVmaj7', symbol: 'maj7' }, { degree: 'V7', symbol: '7' }, { degree: 'vim7', symbol: 'm7' },
      { degree: 'viiø7', symbol: 'm7♭5' },
    ],
  };

  // 返回 key 大调的 7 个顺阶和弦 {degree, num, root, symbol, name, notes};非法调返回 null
  function diatonicChords(key, sevenths = false) {
    if (!NOTE_NAMES.includes(key)) return null;
    const k = noteIndex(key);
    return DIATONIC[sevenths ? 'seventh' : 'triad'].map((c, i) => {
      const root = NOTE_NAMES[(k + MAJOR_SCALE[i]) % 12];
      return { degree: c.degree, num: i + 1, root, symbol: c.symbol, name: root + c.symbol, notes: chordNotes(root, c.symbol) };
    });
  }

  // 音阶表:intervals 为相对根音的半音数
  const SCALES = [
    { id: 'major', name: '自然大调', intervals: [0, 2, 4, 5, 7, 9, 11] },
    { id: 'minor', name: '自然小调', intervals: [0, 2, 3, 5, 7, 8, 10] },
    { id: 'majorPent', name: '大调五声', intervals: [0, 2, 4, 7, 9] },
    { id: 'minorPent', name: '小调五声', intervals: [0, 3, 5, 7, 10] },
    { id: 'blues', name: '布鲁斯', intervals: [0, 3, 5, 6, 7, 10] },
  ];

  function scaleNotes(root, scaleId) {
    const sc = SCALES.find(s => s.id === scaleId);
    if (!sc || !NOTE_NAMES.includes(root)) return null;
    const r = noteIndex(root);
    return sc.intervals.map(i => NOTE_NAMES[(r + i) % 12]);
  }

  // 把位 = 6 弦上每个音阶音起始的 5 品窗口,按品位排序编号(大调 7 个、五声 5 个、布鲁斯 6 个)
  function scalePositions(root, scaleId, fretCount = 12) {
    const notes = scaleNotes(root, scaleId);
    if (!notes) return null;
    const open6 = noteIndex(STRING_OPEN_NOTE[6]);
    const frets = [...new Set(notes.map(n => (noteIndex(n) - open6 + 12) % 12))].sort((a, b) => a - b);
    return frets.map((f, i) => ({ index: i + 1, start: f, end: Math.min(f + 4, fretCount), startNote: pitchName(6, f) }));
  }

  // 把位窗口内的音阶序列: 6弦→1弦、品位升序(整体音高递增),供模进练习按序取音
  function scaleSequence(root, scaleId, pos, strings = [6, 5, 4, 3, 2, 1]) {
    const notes = scaleNotes(root, scaleId);
    if (!notes || !pos) return null;
    const out = [];
    for (const s of strings) {
      for (let f = pos.start; f <= pos.end; f++) {
        const n = pitchName(s, f);
        if (notes.includes(n)) out.push({ string: s, fret: f, note: n });
      }
    }
    return out;
  }

  // 五度圈: 从 C 起顺时针每步上行纯五度(+7 半音)
  const CIRCLE_FIFTHS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F'];
  // 调号: 正数=升号数,负数=降号数(降号侧取常用写法,如 C# 按 D♭=5♭)
  const KEY_SIGNATURES = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': -5, 'G#': -4, 'D#': -3, 'A#': -2, F: -1 };
  // 降号侧常用同音异名
  const KEY_ALIAS = { 'C#': 'D♭', 'G#': 'A♭', 'D#': 'E♭', 'A#': 'B♭', 'F#': 'G♭' };

  // 关系小调: 主音下行小三度(+9 半音)
  function relativeMinor(key) {
    if (!NOTE_NAMES.includes(key)) return null;
    return NOTE_NAMES[(noteIndex(key) + 9) % 12] + 'm';
  }

  // 关系大调: 小调主音上行小三度(+3 半音)
  function relativeMajor(minorRoot) {
    if (!NOTE_NAMES.includes(minorRoot)) return null;
    return NOTE_NAMES[(noteIndex(minorRoot) + 3) % 12];
  }

  // 自然小调顺阶三和弦: i ii° III iv v VI VII
  const NAT_MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];
  const MINOR_DIATONIC_TRIAD = [
    { degree: 'i', symbol: 'm' }, { degree: 'ii°', symbol: 'dim' }, { degree: 'III', symbol: '' },
    { degree: 'iv', symbol: 'm' }, { degree: 'v', symbol: 'm' }, { degree: 'VI', symbol: '' }, { degree: 'VII', symbol: '' },
  ];

  function minorDiatonicChords(root) {
    if (!NOTE_NAMES.includes(root)) return null;
    const k = noteIndex(root);
    return MINOR_DIATONIC_TRIAD.map((c, i) => {
      const r = NOTE_NAMES[(k + NAT_MINOR_SCALE[i]) % 12];
      return { degree: c.degree, num: i + 1, root: r, symbol: c.symbol, name: r + c.symbol, notes: chordNotes(r, c.symbol) };
    });
  }

  // 十二小节布鲁斯(快速换 IV 的常见形式): 每小节 I/IV/V,全用属七和弦
  const BLUES_12BAR = ['I', 'IV', 'I', 'I', 'IV', 'IV', 'I', 'I', 'V', 'IV', 'I', 'V'];
  const BLUES_DEGREE_ROOT = { I: 0, IV: 5, V: 7 };

  // 返回 12 个小节 {bar, degree, root, name, notes};非法调返回 null
  function bluesChords(key) {
    if (!NOTE_NAMES.includes(key)) return null;
    const k = noteIndex(key);
    return BLUES_12BAR.map((d, i) => {
      const root = NOTE_NAMES[(k + BLUES_DEGREE_ROOT[d]) % 12];
      return { bar: i + 1, degree: d + '7', root, name: root + '7', notes: chordNotes(root, '7') };
    });
  }

  return { NOTE_NAMES, NATURAL_NOTES, KEYS, STRING_OPEN_NOTE, noteIndex, pitchName, midiNote, frequency, degreeLabel, CHORD_TYPES, chordNotes, CHORD_SHAPES, BARRE_SHAPES, chordShape, chordShapes, candidatePositions, generateGuessNote, generateFindNote, generateChordQuiz, diatonicChords, SCALES, scaleNotes, scalePositions, scaleSequence, CIRCLE_FIFTHS, KEY_SIGNATURES, KEY_ALIAS, relativeMinor, relativeMajor, minorDiatonicChords, bluesChords };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Music;
