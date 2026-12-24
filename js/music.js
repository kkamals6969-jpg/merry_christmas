/**
 * Procedural Background Christmas Music (Web Audio API)
 *
 * Synthesizes a gentle, looping bell rendition of the "Jingle Bells" chorus
 * (public domain) with soft bass notes and sleigh-bell shimmer. No external
 * audio files are needed. Playback starts on the first user gesture to comply
 * with browser autoplay policies, and can be muted from the control bar.
 */

const TEMPO = 140; // BPM
const BEAT_SEC = 60 / TEMPO;
const LOOP_BEATS = 64; // 16 bars of 4/4
const MASTER_VOLUME = 0.16;

const NOTE_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteToFreq(name) {
  const match = /^([A-G])(#?)(\d)$/.exec(name);
  const midi = (Number(match[3]) + 1) * 12 + NOTE_SEMITONES[match[1]] + (match[2] ? 1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// [startBeat, durationBeats, note] — "Jingle Bells" chorus in C major
const MELODY = [
  [0, 1, 'E5'], [1, 1, 'E5'], [2, 2, 'E5'],
  [4, 1, 'E5'], [5, 1, 'E5'], [6, 2, 'E5'],
  [8, 1, 'E5'], [9, 1, 'G5'], [10, 1.5, 'C5'], [11.5, 0.5, 'D5'],
  [12, 3, 'E5'],

  [16, 1, 'F5'], [17, 1, 'F5'], [18, 1.5, 'F5'], [19.5, 0.5, 'F5'],
  [20, 1, 'F5'], [21, 1, 'E5'], [22, 1, 'E5'], [23, 0.5, 'E5'], [23.5, 0.5, 'E5'],
  [24, 1, 'E5'], [25, 1, 'D5'], [26, 1, 'D5'], [27, 1, 'E5'],
  [28, 2, 'D5'], [30, 2, 'G5'],

  [32, 1, 'E5'], [33, 1, 'E5'], [34, 2, 'E5'],
  [36, 1, 'E5'], [37, 1, 'E5'], [38, 2, 'E5'],
  [40, 1, 'E5'], [41, 1, 'G5'], [42, 1.5, 'C5'], [43.5, 0.5, 'D5'],
  [44, 3, 'E5'],

  [48, 1, 'F5'], [49, 1, 'F5'], [50, 1.5, 'F5'], [51.5, 0.5, 'F5'],
  [52, 1, 'F5'], [53, 1, 'E5'], [54, 1, 'E5'], [55, 0.5, 'E5'], [55.5, 0.5, 'E5'],
  [56, 1, 'G5'], [57, 1, 'G5'], [58, 1, 'F5'], [59, 1, 'D5'],
  [60, 4, 'C5'],
];

// Bass root note for each of the 16 bars
const BASS_ROOTS = [
  'C3', 'C3', 'C3', 'C3',
  'F3', 'C3', 'G3', 'G3',
  'C3', 'C3', 'C3', 'C3',
  'F3', 'C3', 'G3', 'C3',
];

export class ChristmasMusic {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.timerId = null;
    this.muted = false;
    this.loopStartTime = null;
    this.eventIndex = 0;

    this.events = this._buildEvents();
    this._armUnlock();
  }

  _buildEvents() {
    const events = [];

    for (const [beat, dur, note] of MELODY) {
      events.push({
        beat,
        kind: 'melody',
        freq: noteToFreq(note),
        dur: dur * BEAT_SEC,
        level: 0.55,
      });
    }

    BASS_ROOTS.forEach((note, bar) => {
      events.push({
        beat: bar * 4,
        kind: 'bass',
        freq: noteToFreq(note),
        dur: 1.5 * BEAT_SEC,
        level: 0.38,
      });

      // Soft sleigh-bell shimmer on beats 1 and 3 of each bar
      events.push({ beat: bar * 4, kind: 'jingle', level: 0.05 });
      events.push({ beat: bar * 4 + 2, kind: 'jingle', level: 0.035 });
    });

    return events.sort((a, b) => a.beat - b.beat);
  }

  _createNoiseBuffer() {
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Creates / resumes the AudioContext on a user gesture and starts scheduling.
   */
  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : MASTER_VOLUME;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer();
    }

    if (this.ctx.state !== 'running') {
      this.ctx.resume().then(() => this._startScheduler()).catch(() => {});
    } else {
      this._startScheduler();
    }
  }

  _armUnlock() {
    const trigger = () => {
      this.unlock();
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', trigger);
        window.removeEventListener('keydown', trigger);
        window.removeEventListener('touchstart', trigger);
      }
    };

    window.addEventListener('pointerdown', trigger, { passive: true });
    window.addEventListener('keydown', trigger);
    window.addEventListener('touchstart', trigger, { passive: true });
    trigger(); // Autoplay is permitted in some contexts; otherwise the first gesture resumes it.
  }

  _startScheduler() {
    if (this.timerId !== null) return;
    this.timerId = window.setInterval(() => this._schedule(), 25);
    this._schedule();
  }

  _schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const lookahead = 0.15;
    const loopDuration = LOOP_BEATS * BEAT_SEC;

    if (this.loopStartTime === null) {
      this.loopStartTime = now + 0.06;
      this.eventIndex = 0;
    }

    // Resync to the correct musical position if the tab was backgrounded
    if (now - this.loopStartTime >= loopDuration) {
      const loopsPassed = Math.floor((now - this.loopStartTime) / loopDuration);
      this.loopStartTime += loopsPassed * loopDuration;
      const offset = now - this.loopStartTime;
      let idx = 0;
      while (idx < this.events.length && this.events[idx].beat * BEAT_SEC < offset - 0.05) {
        idx++;
      }
      this.eventIndex = idx;
    }

    while (true) {
      const ev = this.events[this.eventIndex];
      const eventTime = this.loopStartTime + ev.beat * BEAT_SEC;
      if (eventTime > now + lookahead) break;

      if (eventTime >= now - 0.05) {
        this._playEvent(ev, eventTime);
      }

      this.eventIndex++;
      if (this.eventIndex >= this.events.length) {
        this.eventIndex = 0;
        this.loopStartTime += loopDuration;
      }
    }
  }

  _playEvent(ev, time) {
    if (ev.kind === 'melody') {
      this._playBell(ev.freq, time, ev.dur, ev.level);
    } else if (ev.kind === 'bass') {
      this._playBass(ev.freq, time, ev.dur, ev.level);
    } else if (ev.kind === 'jingle') {
      this._playJingle(time, ev.level);
    }
  }

  // Warm bell-like tone: triangle fundamental + quick-decaying harmonic
  _playBell(freq, start, dur, level) {
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    osc.type = 'triangle';
    overtone.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    overtone.frequency.setValueAtTime(freq * 2, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.08, dur * 0.94));

    overGain.gain.setValueAtTime(0.0001, start);
    overGain.gain.exponentialRampToValueAtTime(level * 0.28, start + 0.008);
    overGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.06, dur * 0.45));

    osc.connect(gain).connect(this.masterGain);
    overtone.connect(overGain).connect(this.masterGain);

    osc.start(start);
    overtone.start(start);
    osc.stop(start + dur + 0.05);
    overtone.stop(start + dur + 0.05);
  }

  _playBass(freq, start, dur, level) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(gain).connect(this.masterGain);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  _playJingle(start, level) {
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    src.buffer = this.noiseBuffer;
    filter.type = 'highpass';
    filter.frequency.value = 5500;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(start);
    src.stop(start + 0.12);
  }

  /**
   * Smoothly mutes or unmutes the background music.
   */
  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : MASTER_VOLUME,
        this.ctx.currentTime,
        0.04
      );
    }
  }
}
