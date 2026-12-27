export type MusicStyle = 'off' | 'gothic' | 'garden' | 'happy';

export const MUSIC_STYLE_LABELS: Record<MusicStyle, string> = {
  off: '无配乐',
  gothic: '哥特八音盒',
  garden: '俏皮花园',
  happy: '欢乐牌桌',
};

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let bgmGain: GainNode | null = null;
let sfxGain: GainNode | null = null;

let sfxMuted = false;
let currentStyle: MusicStyle = 'off';
let schedulerTimer: number | null = null;
let stepIndex = 0;
let htmlAudio: HTMLAudioElement | null = null;

// MIDI 音高转频率
function midiToFreq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();

    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.85;
    masterGain.connect(audioCtx.destination);

    bgmGain = audioCtx.createGain();
    bgmGain.gain.value = 0.22;
    bgmGain.connect(masterGain);

    sfxGain = audioCtx.createGain();
    sfxGain.gain.value = sfxMuted ? 0 : 0.72;
    sfxGain.connect(masterGain);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundMuted(v: boolean) {
  sfxMuted = v;
  if (sfxGain) {
    sfxGain.gain.value = v ? 0 : 0.72;
  }
}

export function isSoundMuted(): boolean {
  return sfxMuted;
}

export function getMusicStyle(): MusicStyle {
  return currentStyle;
}

// =========================================================================
// BGM 合成乐器原语
// =========================================================================

/** 八音盒音色（基波 + 清脆高泛音） */
function playMusicBoxNote(ctx: AudioContext, dest: AudioNode, midi: number, dur: number, vel = 0.32) {
  const t = ctx.currentTime;
  const f = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(f, t);

  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(f * 2.0, t);

  const g2 = ctx.createGain();
  g2.gain.value = 0.2;

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vel, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

  osc1.connect(g);
  osc2.connect(g2);
  g2.connect(g);
  g.connect(dest);

  osc1.start(t);
  osc2.start(t);
  osc1.stop(t + dur + 0.02);
  osc2.stop(t + dur + 0.02);
}

/** 拨弦/木琴音色（适合花园 & 欢乐风格） */
function playPluckNote(
  ctx: AudioContext,
  dest: AudioNode,
  midi: number,
  dur: number,
  vel = 0.28,
  wave: OscillatorType = 'triangle',
  cutoff = 2400
) {
  const t = ctx.currentTime;
  const f = midiToFreq(midi);
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();

  osc.type = wave;
  osc.frequency.setValueAtTime(f, t);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.25), t + dur);

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vel, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

  osc.connect(filter);
  filter.connect(g);
  g.connect(dest);

  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** 低音拨弦伴奏 */
function playBassNote(ctx: AudioContext, dest: AudioNode, midi: number, dur: number, vel = 0.26) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(midiToFreq(midi), t);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(420, t);

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vel, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

  osc.connect(filter);
  filter.connect(g);
  g.connect(dest);

  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** 极轻打击点缀（木鱼 / 沙锤） */
function playSoftPerc(ctx: AudioContext, dest: AudioNode, kind: 'hat' | 'wood', vel = 0.09) {
  const t = ctx.currentTime;
  if (kind === 'wood') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.045);
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.055);
    return;
  }
  const len = Math.floor(ctx.sampleRate * 0.04);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 5200;
  const g = ctx.createGain();
  g.gain.value = vel;
  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(t);
}

// =========================================================================
// 3 套风格循环编曲
// =========================================================================

// 1) 哥特八音盒（类第五人格）：A 和声小调 3/4 拍圆舞曲，24 步（8 小节）
const GOTHIC_MELODY: (number | null)[] = [
  76, null, 72, 71, 69, null,
  74, null, 72, 71, null, 68,
  72, null, 76, 81, 80, null,
  76, null, 74, 72, 71, null,
  77, null, 76, 74, 72, null,
  74, null, 71, 68, null, 71,
  72, 71, 69, 68, 69, null,
  null, null, 76, 72, 71, 68,
];
const GOTHIC_BASS: (number | null)[] = [
  45, null, null, 52, null, null,
  45, null, null, 52, null, null,
  50, null, null, 57, null, null,
  40, null, null, 47, null, null,
  41, null, null, 48, null, null,
  50, null, null, 40, null, null,
  45, null, null, 40, null, null,
  45, null, null, 52, null, null,
];
const GOTHIC_CHORDS: (number[] | null)[] = [
  null, [60, 64], [60, 64], null, [60, 64], [60, 64],
  null, [62, 65], [62, 65], null, [59, 64], [59, 64],
  null, [60, 64], [60, 64], null, [60, 64], [60, 64],
  null, [59, 62], [59, 62], null, [56, 62], [56, 62],
  null, [60, 65], [60, 65], null, [60, 65], [60, 65],
  null, [62, 65], [62, 65], null, [56, 62], [56, 62],
  null, [60, 64], [60, 64], null, [56, 62], [56, 62],
  null, [60, 64], [60, 64], null, [59, 64], [59, 64],
];

// 2) 俏皮花园（类植物大战僵尸）：D 小调/F 大调跳跃 8 分音符，32 步
const GARDEN_MELODY: (number | null)[] = [
  69, null, 72, null, 74, 72, 69, null,
  65, null, 69, 67, 65, null, 64, null,
  62, null, 65, null, 69, 72, 74, null,
  76, null, 74, 72, 70, null, 69, null,
  74, null, 77, null, 76, 74, 72, null,
  70, null, 74, 72, 69, null, 67, null,
  65, null, 69, null, 67, 65, 64, null,
  62, null, 64, 65, 69, null, null, null,
];
const GARDEN_BASS: (number | null)[] = [
  50, null, 45, null, 50, null, 45, null,
  41, null, 48, null, 41, null, 45, null,
  50, null, 45, null, 50, null, 48, null,
  46, null, 41, null, 45, null, 49, null,
  50, null, 45, null, 48, null, 43, null,
  46, null, 41, null, 45, null, 40, null,
  41, null, 48, null, 43, null, 45, null,
  50, null, 45, null, 50, null, null, null,
];

// 3) 欢乐牌桌（类欢乐斗地主）：C 大调明快弹跳，32 步
const HAPPY_MELODY: (number | null)[] = [
  72, null, 76, 79, 81, null, 79, null,
  76, 74, 72, null, 74, null, null, null,
  74, null, 77, 79, 83, null, 79, null,
  77, 74, 72, null, 76, null, null, null,
  72, 76, 79, 84, 83, null, 81, null,
  79, 76, 72, 74, 76, null, null, null,
  77, 76, 74, 72, 71, 74, 79, null,
  76, 74, 72, null, 72, null, null, null,
];
const HAPPY_BASS: (number | null)[] = [
  48, null, 55, null, 48, null, 55, null,
  43, null, 50, null, 43, null, 50, null,
  45, null, 52, null, 41, null, 48, null,
  43, null, 50, null, 48, null, 55, null,
  48, null, 55, null, 45, null, 52, null,
  41, null, 48, null, 43, null, 50, null,
  41, null, 48, null, 43, null, 55, null,
  48, null, 55, null, 48, null, null, null,
];

function startSynthLoop(style: Exclude<MusicStyle, 'off'>) {
  stopSynthLoop();
  const ctx = ensureCtx();
  if (!ctx || !bgmGain) return;

  stepIndex = 0;
  const intervalMs = style === 'gothic' ? 260 : style === 'garden' ? 215 : 195;

  const tick = () => {
    const c = audioCtx;
    const g = bgmGain;
    if (!c || !g || currentStyle !== style) return;
    const i = stepIndex;

    if (style === 'gothic') {
      const len = GOTHIC_MELODY.length;
      const idx = i % len;
      const m = GOTHIC_MELODY[idx];
      const b = GOTHIC_BASS[idx];
      const ch = GOTHIC_CHORDS[idx];
      if (m !== null) playMusicBoxNote(c, g, m, 0.95, 0.36);
      if (b !== null) playBassNote(c, g, b, 0.72, 0.3);
      if (ch) ch.forEach((n) => playPluckNote(c, g, n, 0.24, 0.08, 'sine', 1200));
    } else if (style === 'garden') {
      const len = GARDEN_MELODY.length;
      const idx = i % len;
      const m = GARDEN_MELODY[idx];
      const b = GARDEN_BASS[idx];
      if (m !== null) playPluckNote(c, g, m, 0.34, 0.34, 'triangle', 2600);
      if (b !== null) playBassNote(c, g, b, 0.38, 0.28);
      if (idx % 4 === 2) playSoftPerc(c, g, 'wood', 0.12);
      if (idx % 2 === 1) playSoftPerc(c, g, 'hat', 0.055);
    } else {
      const len = HAPPY_MELODY.length;
      const idx = i % len;
      const m = HAPPY_MELODY[idx];
      const b = HAPPY_BASS[idx];
      if (m !== null) playPluckNote(c, g, m, 0.28, 0.32, 'triangle', 3200);
      if (b !== null) playBassNote(c, g, b, 0.32, 0.28);
      if (idx % 2 === 0) playSoftPerc(c, g, 'wood', idx % 4 === 0 ? 0.1 : 0.06);
      if (idx % 2 === 1) playSoftPerc(c, g, 'hat', 0.07);
    }
    stepIndex++;
  };

  tick();
  schedulerTimer = window.setInterval(tick, intervalMs);
}

function stopSynthLoop() {
  if (schedulerTimer !== null) {
    window.clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

function stopHtmlAudio() {
  if (htmlAudio) {
    htmlAudio.pause();
    htmlAudio.currentTime = 0;
    htmlAudio = null;
  }
}

/** 切换并启动背景音乐（优先加载 /audio/bgm-<style>.mp3，不存在则自动用内置 Web Audio 编曲） */
export function setMusicStyle(style: MusicStyle) {
  currentStyle = style;
  stopSynthLoop();
  stopHtmlAudio();

  if (style === 'off' || typeof window === 'undefined') return;

  ensureCtx();
  // 先探测用户是否放了真实 MP3 资源
  const candidate = `/audio/bgm-${style}.mp3`;
  const audio = new Audio(candidate);
  audio.loop = true;
  audio.volume = 0.28;

  let fellBack = false;
  const fallbackToSynth = () => {
    if (fellBack || currentStyle !== style) return;
    fellBack = true;
    startSynthLoop(style);
  };

  audio.addEventListener('error', fallbackToSynth, { once: true });
  audio
    .play()
    .then(() => {
      if (currentStyle !== style) {
        audio.pause();
        return;
      }
      htmlAudio = audio;
    })
    .catch(fallbackToSynth);
}

// =========================================================================
// 立体卡牌交互与牌型音效
// =========================================================================

export function playSelectTick() {
  if (sfxMuted) return;
  const ctx = ensureCtx();
  if (!ctx || !sfxGain) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(720, t);
  osc.frequency.exponentialRampToValueAtTime(460, t + 0.032);
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
  osc.connect(g);
  g.connect(sfxGain);
  osc.start(t);
  osc.stop(t + 0.04);
}

export function playCardDeal() {
  if (sfxMuted) return;
  const ctx = ensureCtx();
  if (!ctx || !sfxGain) return;
  const t = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * 0.06);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.32));
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1750, t);
  filter.Q.setValueAtTime(0.9, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.11, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  src.connect(filter);
  filter.connect(g);
  g.connect(sfxGain);
  src.start(t);
}

export function playCardSnap() {
  if (sfxMuted) return;
  const ctx = ensureCtx();
  if (!ctx || !sfxGain) return;
  const t = ctx.currentTime;

  // 低频拍桌闷响
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(210, t);
  osc.frequency.exponentialRampToValueAtTime(72, t + 0.075);
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
  osc.connect(g);
  g.connect(sfxGain);
  osc.start(t);
  osc.stop(t + 0.09);

  // 高频纸面清脆“啪”
  playCardDeal();
}

export function playPassSound() {
  if (sfxMuted) return;
  const ctx = ensureCtx();
  if (!ctx || !sfxGain) return;
  playPluckNote(ctx, sfxGain, 58, 0.14, 0.1, 'sine', 900);
}

export function playBidSound(accept: boolean) {
  if (sfxMuted) return;
  const ctx = ensureCtx();
  if (!ctx || !sfxGain) return;
  if (accept) {
    playPluckNote(ctx, sfxGain, 64, 0.14, 0.16, 'triangle', 2200);
    window.setTimeout(() => {
      if (audioCtx && sfxGain) playPluckNote(audioCtx, sfxGain, 71, 0.22, 0.18, 'triangle', 2600);
    }, 85);
  } else {
    playPluckNote(ctx, sfxGain, 55, 0.16, 0.1, 'sine', 800);
  }
}

export function playSequenceSound() {
  if (sfxMuted) return;
  const ctx = ensureCtx();
  if (!ctx || !sfxGain) return;
  const notes = [60, 64, 67, 72, 76];
  notes.forEach((m, i) => {
    window.setTimeout(() => {
      if (!audioCtx || !sfxGain || sfxMuted) return;
      playPluckNote(audioCtx, sfxGain, m, 0.22, 0.14, 'triangle', 2800);
    }, i * 55);
  });
}

export function playBombImpact(tier: 'four' | 'five' | 'joker' = 'four') {
  if (sfxMuted) return;
  const ctx = ensureCtx();
  if (!ctx || !sfxGain) return;
  const t = ctx.currentTime;

  // 低沉重击波
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(tier === 'joker' ? 160 : 135, t);
  osc.frequency.exponentialRampToValueAtTime(30, t + 0.42);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(tier === 'joker' ? 680 : 480, t);
  filter.frequency.exponentialRampToValueAtTime(85, t + 0.42);
  g.gain.setValueAtTime(tier === 'joker' ? 0.26 : 0.2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  osc.connect(filter);
  filter.connect(g);
  g.connect(sfxGain);
  osc.start(t);
  osc.stop(t + 0.48);

  // 爆鸣噪音尾
  const len = Math.floor(ctx.sampleRate * 0.28);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1400, t);
  lp.frequency.exponentialRampToValueAtTime(180, t + 0.28);
  const ng = ctx.createGain();
  ng.gain.value = tier === 'joker' ? 0.22 : 0.14;
  src.connect(lp);
  lp.connect(ng);
  ng.connect(sfxGain);
  src.start(t);

  // 五花/王炸叠加耀眼金属和弦
  if (tier === 'five' || tier === 'joker') {
    const chord = tier === 'joker' ? [72, 76, 79, 84] : [69, 73, 76];
    chord.forEach((m, i) => {
      window.setTimeout(() => {
        if (audioCtx && sfxGain && !sfxMuted) playMusicBoxNote(audioCtx, sfxGain, m, 0.7, 0.14);
      }, i * 35);
    });
  }
}

export function playChime(positive = true) {
  if (sfxMuted) return;
  const ctx = ensureCtx();
  if (!ctx || !sfxGain) return;
  const notes = positive ? [60, 64, 67, 72] : [60, 58, 55];
  notes.forEach((m, i) => {
    window.setTimeout(() => {
      if (!audioCtx || !sfxGain || sfxMuted) return;
      playMusicBoxNote(audioCtx, sfxGain, m, positive ? 0.55 : 0.4, 0.18);
    }, i * 95);
  });
}
