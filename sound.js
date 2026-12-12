let voices
export function useVoices(bank) {
  voices = bank
}
let context, master, voiceSource, meter, levels
let wind, windGain, rhythm
const buffers = new Map()
let speechToken = 0,
  listener
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition
export const audio = { muted: false, listening: false, voice: !!Rec, talking: false, actor: null }
export function articulation(actor) {
  if (!meter || audio.actor !== actor || !audio.talking) return 0
  meter.getByteTimeDomainData(levels)
  let energy = 0
  for (const value of levels) energy += (value - 128) ** 2
  return Math.min(1, Math.sqrt(energy / levels.length) / 17)
}
export function tone(hz = 587, duration = 0.5, volume = 0.15, delay = 0, end = hz) {
  if (!context || audio.muted) return
  const start = context.currentTime + delay
  const o = context.createOscillator(),
    g = context.createGain()
  o.frequency.setValueAtTime(hz, start)
  o.frequency.exponentialRampToValueAtTime(end, start + duration)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(volume, start + 0.022)
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  o.connect(g).connect(master)
  o.start(start)
  o.stop(start + duration)
}
export function chime() {
  tone()
  tone(880, 0.85, 0.092, 0.14)
}
export function rideWind(moving) {
  if (windGain) windGain.gain.setTargetAtTime(moving ? 0.09 : 0, context.currentTime, 0.06)
}
export function rideMusic(active) {
  if (!context) return
  wind?.stop()
  wind = null
  windGain = null
  clearInterval(rhythm)
  if (!active) return
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  wind = context.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 850
  windGain = context.createGain()
  windGain.gain.value = 0
  wind.connect(filter).connect(windGain).connect(master)
  wind.start()
  let beat = 0
  const riff = [294, 440, 587, 740, 880, 740, 587, 440, 392, 494, 587, 784, 880, 659, 554, 440]
  rhythm = setInterval(() => {
    if (context.state !== 'running') return
    if (beat % 4 === 0) tone(142, 0.26, 0.14, 0, 44)
    tone(riff[beat], 0.36, audio.talking ? 0.024 : 0.053)
    beat = (beat + 1) % riff.length
  }, 103)
}
export function startMusic() {
  if (!context) {
    const Engine = window.AudioContext || window.webkitAudioContext
    if (!Engine) return
    context = new Engine()
    master = context.createGain()
    master.gain.value = audio.muted ? 0 : 0.75
    master.connect(context.destination)
    meter = context.createAnalyser()
    meter.fftSize = 1024
    levels = new Uint8Array(meter.fftSize)
    meter.connect(master)
    const song = [
      294, 440, 587, 659, 740, 0, 587, 440, 247, 370, 494, 587, 554, 0, 494, 0, 196, 294, 392, 494, 587, 0,
      740, 659, 220, 330, 440, 554, 494, 0, 440, 0,
    ]
    let n = 0
    setInterval(() => {
      if (context.state !== 'running' || audio.listening || audio.muted || wind) return
      const note = song[n]
      const gain = audio.talking ? 0.38 : 1
      if (n % 8 === 0) tone(note / 2, 5, 0.038 * gain)
      if (note) tone(note, 2.6, 0.025 * gain)
      n = (n + 1) % song.length
    }, 652)
  }
  context.resume()
}
export function stopVoice() {
  speechToken++
  voiceSource?.stop()
  voiceSource = null
  audio.actor = null
  if (listener) listener.abort()
  listener = null
  audio.listening = false
  audio.talking = false
}
export function pauseSound() {
  stopVoice()
  context?.suspend()
}
export function mute() {
  audio.muted = !audio.muted
  if (master) master.gain.value = audio.muted ? 0 : 0.75
  if (audio.muted) stopVoice()
}
// The voice bank uses constant 72 kb/s MP3. Keep captions readable when muted.
export function readingTime(actor, text) {
  return (voices[actor]?.[text]?.length ?? 0) / 12000 + 0.42
}
export async function speak(line, speaker = 'finn') {
  stopVoice()
  if (!line || audio.muted || !context) return
  const clip = voices[speaker]?.[line]
  if (!clip) return
  audio.talking = true
  audio.actor = speaker
  const token = speechToken
  const done = () => {
    if (token === speechToken) {
      audio.talking = false
      voiceSource = null
      audio.actor = null
    }
  }
  try {
    if (!buffers.has(clip)) {
      const bytes = Uint8Array.from(atob(clip), (c) => c.charCodeAt(0))
      buffers.set(clip, await context.decodeAudioData(bytes.buffer))
    }
    if (token !== speechToken) return
    voiceSource = context.createBufferSource()
    voiceSource.buffer = buffers.get(clip)
    voiceSource.connect(meter)
    voiceSource.onended = done
    voiceSource.start()
  } catch {
    done()
  }
}
export async function speakSeq(items) {
  stopVoice()
  if (audio.muted || !context) return
  const token = speechToken
  for (const [line, speaker] of items) {
    if (token !== speechToken) return
    const clip = voices[speaker]?.[line]
    if (!clip) continue
    try {
      if (!buffers.has(clip)) {
        const bytes = Uint8Array.from(atob(clip), (c) => c.charCodeAt(0))
        buffers.set(clip, await context.decodeAudioData(bytes.buffer))
      }
      if (token !== speechToken) return
      audio.talking = true
      audio.actor = speaker
      await new Promise((resolve) => {
        let settled = false
        const iv = setInterval(() => {
          if (token !== speechToken) finish()
        }, 120)
        function finish() {
          if (settled) return
          settled = true
          clearInterval(iv)
          resolve()
        }
        voiceSource = context.createBufferSource()
        voiceSource.buffer = buffers.get(clip)
        voiceSource.connect(meter)
        voiceSource.onended = finish
        voiceSource.start()
      })
    } catch {
      // skip missing or undecodable clips
    }
    if (token !== speechToken) return
  }
  if (token === speechToken) {
    audio.talking = false
    audio.actor = null
    voiceSource = null
  }
}
export function listen(result, failed) {
  stopVoice()
  const token = speechToken
  function finish(words) {
    if (token !== speechToken) return
    stopVoice()
    if (words) result(words)
    else failed()
  }
  try {
    listener = new Rec()
    listener.lang = 'en-US'
    listener.maxAlternatives = 1
    listener.onresult = (e) => finish(e.results[0][0].transcript)
    listener.onerror = listener.onend = () => finish('')
    audio.listening = true
    listener.start()
    setTimeout(() => finish(''), 9000)
  } catch {
    finish('')
  }
}
