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

  return { NOTE_NAMES, NATURAL_NOTES, KEYS, STRING_OPEN_NOTE, noteIndex, pitchName, midiNote, frequency, degreeLabel };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Music;
