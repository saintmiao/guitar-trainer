const Music = (() => {
  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  // stringNo: 1 = 高E(最细), 6 = 低E(最粗)
  const STRING_OPEN_NOTE = [null, 'E', 'B', 'G', 'D', 'A', 'E'];
  const STRING_OPEN_MIDI = [null, 64, 59, 55, 50, 45, 40];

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

  return { NOTE_NAMES, STRING_OPEN_NOTE, noteIndex, pitchName, midiNote, frequency };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Music;
