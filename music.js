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

  return { NOTE_NAMES, NATURAL_NOTES, KEYS, STRING_OPEN_NOTE, noteIndex, pitchName, midiNote, frequency, degreeLabel, CHORD_TYPES, chordNotes, candidatePositions, generateGuessNote, generateFindNote };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Music;
