/**
 * Web Audio API 程序化音效系统
 * 无需外部音频文件，所有声音用 OscillatorNode + GainNode 实时合成
 */

let audioCtx = null
let masterGain = null
let muted = false
let masterVolume = 0.5
let ambientNode = null
let initialized = false

// ── 初始化 ──

function getContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)()
    masterGain = audioCtx.createGain()
    masterGain.gain.value = masterVolume
    masterGain.connect(audioCtx.destination)
  }
  // Resume if suspended (autoplay policy)
  if (audioCtx.state === 'suspended') {
    audioCtx.resume()
  }
  return audioCtx
}

function createOsc(type, freq, detune = 0) {
  const ctx = getContext()
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.value = freq
  osc.detune.value = detune
  return osc
}

function createGain(volume = 1, startTime = 0) {
  const ctx = getContext()
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, ctx.currentTime + startTime)
  return gain
}

function connectMaster(gain) {
  gain.connect(masterGain)
  return gain
}

// ── 音效函数 ──

/**
 * 环境音：低频振荡嗡鸣（梦幻氛围）
 * 自动管理单例，防止重叠
 */
function playAmbient() {
  const ctx = getContext()

  // 如果已有环境音在播放，不做处理（避免堆叠）
  if (ambientNode) return

  // 主低频振荡器 (~55Hz, 接近A1低八度)
  const osc1 = createOsc('sine', 55, 0)
  const gain1 = ctx.createGain()
  gain1.gain.setValueAtTime(0.08, ctx.currentTime)
  // 缓慢振荡
  const lfo1 = ctx.createOscillator()
  lfo1.type = 'sine'
  lfo1.frequency.value = 0.3
  const lfo1Gain = ctx.createGain()
  lfo1Gain.gain.value = 0.04
  lfo1.connect(lfo1Gain)
  lfo1Gain.connect(gain1.gain)
  lfo1.start()

  // 次低频振荡器 (~65Hz, 间谐波)
  const osc2 = createOsc('sine', 65, -3)
  const gain2 = ctx.createGain()
  gain2.gain.setValueAtTime(0.04, ctx.currentTime)
  const lfo2 = ctx.createOscillator()
  lfo2.type = 'sine'
  lfo2.frequency.value = 0.2
  const lfo2Gain = ctx.createGain()
  lfo2Gain.gain.value = 0.02
  lfo2.connect(lfo2Gain)
  lfo2Gain.connect(gain2.gain)
  lfo2.start()

  // 第三层：微弱的高频空气声
  const osc3 = createOsc('sine', 220, 5)
  const gain3 = ctx.createGain()
  gain3.gain.setValueAtTime(0.015, ctx.currentTime)

  // 连接
  osc1.connect(gain1)
  osc2.connect(gain2)
  osc3.connect(gain3)
  connectMaster(gain1)
  connectMaster(gain2)
  connectMaster(gain3)

  osc1.start()
  osc2.start()
  osc3.start()

  ambientNode = {
    oscillators: [osc1, osc2, osc3, lfo1, lfo2],
    gains: [gain1, gain2, gain3],
  }
}

/**
 * 停止环境音
 */
function stopAmbient() {
  if (!ambientNode) return
  const ctx = getContext()
  const t = ctx.currentTime

  // 淡出
  ambientNode.gains.forEach(g => {
    g.gain.setValueAtTime(g.gain.value, t)
    g.gain.linearRampToValueAtTime(0, t + 1)
  })
  ambientNode.oscillators.forEach(osc => {
    osc.stop(t + 1.1)
  })

  ambientNode = null
}

/**
 * 打字机音效：短促的高频咔嗒声
 */
let lastTypewriterTime = 0
function playTypewriter() {
  // 限频：每 40ms 最多一次
  const now = Date.now()
  if (now - lastTypewriterTime < 40) return
  lastTypewriterTime = now

  const ctx = getContext()
  const t = ctx.currentTime

  const osc = createOsc('square', 800 + Math.random() * 400)
  const gain = ctx.createGain()

  // 极短促的脉冲
  const vol = 0.03 // 非常安静
  gain.gain.setValueAtTime(vol, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05)

  osc.connect(gain)
  connectMaster(gain)

  osc.start(t)
  osc.stop(t + 0.06)
}

/**
 * 战斗打击音效：噪声爆发 + 低频冲击
 */
function playCombat() {
  const ctx = getContext()
  const t = ctx.currentTime

  // 低频冲击
  const osc = createOsc('sine', 80)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.4, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3)

  osc.connect(gain)
  connectMaster(gain)
  osc.start(t)
  osc.stop(t + 0.35)

  // 噪声爆发层（用 AudioBuffer 产生白噪声）
  const bufferSize = ctx.sampleRate * 0.15
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2)
  }
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  const noiseGain = ctx.createGain()
  noiseGain.gain.setValueAtTime(0.25, t)
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12)

  noise.connect(noiseGain)
  connectMaster(noiseGain)
  noise.start(t)

  // 中频附加层
  const osc2 = createOsc('sawtooth', 160)
  const gain2 = ctx.createGain()
  gain2.gain.setValueAtTime(0.15, t)
  gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.2)

  osc2.connect(gain2)
  connectMaster(gain2)
  osc2.start(t)
  osc2.stop(t + 0.25)
}

/**
 * 回血音效：上行琶音（3个音符）
 */
function playHeal() {
  const ctx = getContext()
  const t = ctx.currentTime
  const notes = [523.25, 659.25, 783.99] // C5, E5, G5

  notes.forEach((freq, i) => {
    const osc = createOsc('sine', freq)
    const gain = ctx.createGain()
    const startTime = t + i * 0.12
    gain.gain.setValueAtTime(0.001, startTime)
    gain.gain.linearRampToValueAtTime(0.25, startTime + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35)

    osc.connect(gain)
    connectMaster(gain)
    osc.start(startTime)
    osc.stop(startTime + 0.4)
  })
}

/**
 * 受伤音效：下行蜂鸣
 */
function playDamage() {
  const ctx = getContext()
  const t = ctx.currentTime

  const osc = createOsc('sawtooth', 400)
  osc.frequency.setValueAtTime(400, t)
  osc.frequency.linearRampToValueAtTime(80, t + 0.4)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.3, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45)

  osc.connect(gain)
  connectMaster(gain)
  osc.start(t)
  osc.stop(t + 0.5)

  // 附加的失真元素：短噪声
  const bufferSize = ctx.sampleRate * 0.1
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.15
  }
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  const noiseGain = ctx.createGain()
  noiseGain.gain.setValueAtTime(0.2, t)
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08)

  noise.connect(noiseGain)
  connectMaster(noiseGain)
  noise.start(t)
}

/**
 * 拾取道具音效：闪烁的高频 ping
 */
function playItemPickup() {
  const ctx = getContext()
  const t = ctx.currentTime

  // 两个高频 ping 快速连续
  const pings = [
    { freq: 1318.5, delay: 0 },     // E6
    { freq: 1760, delay: 0.1 },     // A6
    { freq: 2093, delay: 0.2 },     // C7
  ]

  pings.forEach(({ freq, delay }) => {
    const osc = createOsc('sine', freq)
    const gain = ctx.createGain()
    const start = t + delay
    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(0.2, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3)

    osc.connect(gain)
    // 加法合成丰富谐波
    const osc2 = createOsc('sine', freq * 2)
    const gain2 = ctx.createGain()
    gain2.gain.setValueAtTime(0.001, start)
    gain2.gain.linearRampToValueAtTime(0.08, start + 0.01)
    gain2.gain.exponentialRampToValueAtTime(0.001, start + 0.2)

    connectMaster(gain)
    connectMaster(gain2)

    osc.connect(gain)
    osc2.connect(gain2)

    osc.start(start)
    osc.stop(start + 0.35)
    osc2.start(start)
    osc2.stop(start + 0.25)
  })
}

/**
 * 掷骰子音效：滚动噪声
 */
function playDiceRoll() {
  const ctx = getContext()
  const t = ctx.currentTime
  const duration = 0.6

  // 噪声模拟滚动的沙沙声
  const bufferSize = ctx.sampleRate * duration
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) {
    // 随频率衰减的高频噪声
    const progress = i / bufferSize
    const freqMod = Math.sin(progress * Math.PI * 20) * 0.5 + 0.5
    data[i] = (Math.random() * 2 - 1) * freqMod * Math.pow(1 - progress, 2)
  }
  const noise = ctx.createBufferSource()
  noise.buffer = buffer

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.15, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration)

  noise.connect(gain)
  connectMaster(gain)
  noise.start(t)

  // 结束时一个清脆的"咚"
  const endOsc = createOsc('sine', 440)
  const endGain = ctx.createGain()
  const endTime = t + duration - 0.08
  endGain.gain.setValueAtTime(0.001, endTime)
  endGain.gain.linearRampToValueAtTime(0.18, endTime + 0.01)
  endGain.gain.exponentialRampToValueAtTime(0.001, endTime + 0.15)

  endOsc.connect(endGain)
  connectMaster(endGain)
  endOsc.start(endTime)
  endOsc.stop(endTime + 0.2)
}

/**
 * 翻牌音效：短促的卡牌啪嗒声
 */
function playPokerCard() {
  const ctx = getContext()
  const t = ctx.currentTime

  // 短促的碰撞声：噪声 + 瞬态
  const bufferSize = ctx.sampleRate * 0.06
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) {
    const env = Math.pow(1 - i / bufferSize, 3)
    data[i] = (Math.random() * 2 - 1) * env * 0.6
  }
  const noise = ctx.createBufferSource()
  noise.buffer = buffer

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.3, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08)

  noise.connect(gain)
  connectMaster(gain)
  noise.start(t)

  // 短促的高频泛音"啪"
  const osc = createOsc('triangle', 1200)
  const oscGain = ctx.createGain()
  oscGain.gain.setValueAtTime(0.001, t)
  oscGain.gain.linearRampToValueAtTime(0.12, t + 0.005)
  oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04)

  osc.connect(oscGain)
  connectMaster(oscGain)
  osc.start(t)
  osc.stop(t + 0.05)
}

/**
 * 苏醒音效：戏剧性的揭示（和弦 + 淡入淡出）
 */
function playAwaken() {
  const ctx = getContext()
  const t = ctx.currentTime

  // 大和弦：Cmin9 (降B + C + D# + F + G + D)
  const chordFreqs = [261.63, 293.66, 349.23, 392.0, 440.0, 466.16] // C4 D4 F4 G4 A4 A#4

  chordFreqs.forEach((freq, i) => {
    const osc = createOsc('sine', freq)
    const gain = ctx.createGain()
    const start = t + i * 0.03
    const vol = 0.10 - i * 0.005

    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(vol, start + 0.15)
    gain.gain.setValueAtTime(vol, t + 1.0)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.8)

    osc.connect(gain)
    connectMaster(gain)
    osc.start(start)
    osc.stop(t + 2.0)
  })

  // 泛音层：高频铃声增加神秘感
  const bellFreqs = [1568, 2093, 2637]
  bellFreqs.forEach((freq) => {
    const osc = createOsc('sine', freq)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.001, t + 0.3)
    gain.gain.linearRampToValueAtTime(0.06, t + 0.6)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.5)

    osc.connect(gain)
    connectMaster(gain)
    osc.start(t + 0.3)
    osc.stop(t + 2.6)
  })

  // 缓慢的低频 riser
  const sub = createOsc('sine', 55)
  const subGain = ctx.createGain()
  subGain.gain.setValueAtTime(0.001, t)
  subGain.gain.linearRampToValueAtTime(0.12, t + 0.8)
  subGain.gain.linearRampToValueAtTime(0.001, t + 2.0)
  sub.frequency.setValueAtTime(55, t)
  sub.frequency.linearRampToValueAtTime(110, t + 1.5)

  sub.connect(subGain)
  connectMaster(subGain)
  sub.start(t)
  sub.stop(t + 2.2)
}

/**
 * 升级音效：上行琶音（欢庆）
 */
function playLevelUp() {
  const ctx = getContext()
  const t = ctx.currentTime

  // 五声音阶上行琶音
  const arpeggio = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] // C5 D5 E5 G5 A5 C6

  arpeggio.forEach((freq, i) => {
    const osc = createOsc('triangle', freq)
    const gain = ctx.createGain()
    const start = t + i * 0.1

    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(0.2, start + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4)

    osc.connect(gain)
    connectMaster(gain)
    osc.start(start)
    osc.stop(start + 0.45)

    // 泛音层
    const osc2 = createOsc('sine', freq * 2)
    const gain2 = ctx.createGain()
    gain2.gain.setValueAtTime(0.001, start)
    gain2.gain.linearRampToValueAtTime(0.06, start + 0.03)
    gain2.gain.exponentialRampToValueAtTime(0.001, start + 0.3)

    osc2.connect(gain2)
    connectMaster(gain2)
    osc2.start(start)
    osc2.stop(start + 0.35)
  })

  // 最后一击的延音和弦
  const finalFreqs = [1046.5, 1318.5, 1568.0] // C6 E6 G6
  const finalGains = finalFreqs.map((freq) => {
    const osc = createOsc('sine', freq)
    const gain = ctx.createGain()
    const start = t + arpeggio.length * 0.1

    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(0.12, start + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.8)

    osc.connect(gain)
    connectMaster(gain)
    osc.start(start)
    osc.stop(start + 0.9)
    return gain
  })
}

// ── 控制 ──

function setVolume(vol) {
  masterVolume = Math.max(0, Math.min(1, vol))
  if (masterGain) {
    masterGain.gain.value = muted ? 0 : masterVolume
  }
}

function getVolume() {
  return masterVolume
}

function toggleMute() {
  muted = !muted
  if (masterGain) {
    masterGain.gain.value = muted ? 0 : masterVolume
  }
  return muted
}

function isMuted() {
  return muted
}

/**
 * 初始化音频系统（需用户交互触发）
 * 返回是否首次初始化
 */
function initAudio() {
  if (initialized) return false
  initialized = true
  getContext()
  return true
}

/**
 * 彻底清理音频资源
 */
function dispose() {
  stopAmbient()
  if (audioCtx) {
    audioCtx.close()
    audioCtx = null
    ambientNode = null
    masterGain = null
  }
  initialized = false
}

export function useSound() {
  return {
    // 播放函数
    playAmbient,
    stopAmbient,
    playTypewriter,
    playCombat,
    playHeal,
    playDamage,
    playItemPickup,
    playDiceRoll,
    playPokerCard,
    playAwaken,
    playLevelUp,
    // 控制
    setVolume,
    getVolume,
    toggleMute,
    isMuted,
    initAudio,
    dispose,
  }
}
