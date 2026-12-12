import { createAtlas } from './atlas.js'
import { speakerName } from './cast.js'
import { createPin, helmControls, resetMic, respond, showPhrases, viewControl } from './controls.js'
import { seaAtlas, chapters, scenes, calls, examples, feedback } from './sea-lesson.js'
import { createSea } from './sea-world.js'
import { Dive, finish } from './sea-course.js'
import { icon } from './icons.js'
import voices from './sea-voices.js'
import {
  audio,
  useVoices,
  startMusic,
  stopVoice,
  pauseSound,
  mute,
  speak,
  speakSeq,
  tone,
  chime,
  readingTime,
  rideMusic,
  rideWind,
} from './sound.js'

useVoices(voices)
const $ = (id) => document.getElementById(id)
const state = {
  id: 'cover',
  art: 'poster',
  clock: 0,
  elapsed: 0,
  x: 0.5,
  y: 0.42,
  ride: new Dive(),
  net: false,
  steering: 0,
  pan: 0,
  tilt: 0,
}
let chapter = 0,
  index = 0,
  step,
  overlay = '',
  challenge = false,
  completed = 0
let delay = 0,
  locked = false,
  caption,
  lastFeedback = 0
const swept = new Set()
const helm = helmControls(() => active() && driving(), resetControls)
let atlas,
  buttons = [],
  mapTime = 0,
  paused = false
const started = () => state.id !== 'cover'
const active = () => started() && !overlay && !paused
const driving = () => state.id === 'drive'
const showView = viewControl((follow) => (state.follow = follow))
const drawReady = createSea($('sea'))
let pick
let pins = []
let keepsake
let drag

for (const key of ['badge', 'full', 'sound', 'pause']) $(key).innerHTML = icon(key)
$('repeat').innerHTML = icon('sound')
$('full').hidden = !document.fullscreenEnabled

function resetControls() {
  drag = null
  state.pan = state.tilt = state.steering = 0
  helm.clear()
  $('forward').classList.remove('moving')
  $('forward').textContent = '按住前进'
  rideWind(false)
}
function say(role, en, zh) {
  resetMic()
  caption = { role, en, zh }
  $('speaker').textContent = speakerName(role)
  $('speech').textContent = en
  $('hint').textContent = challenge ? '' : zh
  $('translateLine').hidden = !challenge || !zh
  speak(en, role)
}
function repeat() {
  if (delay > 0) delay = Math.max(delay, readingTime(caption.role, caption.en))
  say(caption.role, caption.en, caption.zh)
}
function hint(key) {
  if (state.clock - lastFeedback < 0.6) return
  lastFeedback = state.clock
  say('finn', ...feedback[key])
}
function speakStory() {
  const story = chapters[chapter][3]
  mapTime = readingTime('narrator', story) + 1
  speak(story, 'narrator')
}
function unmute() {
  if (audio.muted) $('sound').click()
}
function readNote(i) {
  if (i < 0 || i >= completed || paused) return
  const [, word, meaning] = chapters[i]
  const { line, role, zh } = scenes[i].find((scene) => scene.id === examples[i])
  unmute()
  $('story').hidden = false
  $('story').querySelector('strong').textContent = word + '　' + meaning
  $('story').querySelector('p').textContent = line + (challenge ? '' : '　' + zh)
  speakSeq([
    [word, 'player'],
    [line, role],
  ])
}
function modal(mode) {
  resetControls()
  resetMic()
  stopVoice()
  overlay = mode
  $('game').hidden = $('chapter').hidden = true
  $('pause').hidden = mode === 'end'
  $('nextEpisode').hidden = mode !== 'end'
  atlas.chart(chapter, completed, mode === 'log')
  $('translate').hidden = !challenge || mode !== 'intro'
  $('story').querySelector('p').hidden = !$('translate').hidden
  if (mode === 'intro') speakStory()
  if (mode === 'end') {
    $('goal').textContent = '六站全亮，万尾归海！'
    $('story').querySelector('strong').textContent = 'My first day in front.'
    $('story').querySelector('p').textContent = '潜航穿过 3 道关卡　·　点亮的站点可以重听单词和原句'
    if (keepsake) $('story').prepend(keepsake)
    $('retell').hidden = true
    $('continue').textContent = '再玩一次'
  }
}
function closeMap() {
  const mode = overlay
  if (paused || !mode) return
  if (mode === 'end') return start()
  overlay = ''
  $('atlas').hidden = true
  $('game').hidden = $('chapter').hidden = false
  stopVoice()
  if (mode === 'intro') enter(0)
  else repeat()
}
function pause() {
  if (paused || !started() || overlay === 'end') return
  paused = true
  resetControls()
  pauseSound()
  resetMic()
  $('overlay').hidden = false
  $('heading').textContent = '航行暂停'
  $('message').textContent =
    driving() && !overlay
      ? '按住「前进」或 W / ↑ 开船，松开停车。按左右箭头或 A / D 掌舵。'
      : '拖动画面看四周，移动探照灯寻找线索。点击左上角航海日志重听线索。'
}
function resume() {
  if (!paused) return
  paused = false
  $('overlay').hidden = true
  startMusic()
  if (overlay === 'intro') speakStory()
  else if (!overlay) repeat()
}
function start() {
  keepsake?.remove()
  keepsake = null
  paused = false
  $('overlay').hidden = true
  startMusic()
  rideMusic(false)
  state.ride = new Dive()
  Object.assign(state, { id: 'begin', art: 'reef', elapsed: 0, net: false, reach: null })
  completed = chapter = 0
  swept.clear()
  $('cover').hidden = $('brand').hidden = true
  document.body.classList.add('playing')
  $('answers').replaceChildren()
  modal('intro')
}
function enter(i) {
  resetControls()
  index = i
  step = scenes[chapter][i]
  Object.assign(state, { id: step.id, art: step.art, elapsed: 0, x: 0.5, y: 0.42 })
  locked = false
  delay = step.auto ? Math.max(step.auto, readingTime(step.role, step.line)) : 0
  lastFeedback = -1
  atlas.progress(chapter, completed)
  $('aim').hidden = !['wall', 'fish', 'windows'].includes(step.art)
  aim(0.5, 0.42)
  $('answers').replaceChildren()
  buttons = []
  $('targets').replaceChildren()
  pins = []
  if (['find', 'knock', 'friend'].includes(step.id)) {
    pins = ['左边', '中间', '右边'].map((label) => {
      const pin = createPin('', step.id === 'knock' ? 'hand' : 'find')
      pin.btn.setAttribute('aria-label', label + (step.id === 'knock' ? '的舷窗' : '的小鱼'))
      pin.btn.onclick = () => explore(pin.x, pin.y, true)
      buttons.push(pin.btn)
      return pin
    })
  }
  $('task').textContent = step.task ?? ''
  $('rings').hidden = $('steer').hidden = !driving()
  showView(['reef', 'mouth', 'school', 'hull', 'open', 'afraid', 'drive', 'freedom'].includes(step.art))
  say(step.role, step.line, step.zh)
  if (step.options) {
    buttons = respond({
      phrases: step.options,
      independent: challenge || ['lead', 'report'].includes(step.id),
      canAnswer: () => active() && !locked,
      hint: (text) => ($('task').textContent = text),
      answer,
    })
  }
  if (step.action) {
    const button = document.createElement('button')
    button.innerHTML = icon('go') + step.action
    button.onclick = next
    $('answers').append(button)
    buttons.push(button)
  }
  if (driving()) {
    $('rings').innerHTML = icon('star').repeat(3)
    rideMusic(true)
    drive(0)
  }
}
function next() {
  if (!active()) return
  if (index + 1 < scenes[chapter].length) return enter(index + 1)
  completed = chapter + 1
  chime()
  if (completed === chapters.length) return modal('end')
  chapter++
  modal('intro')
}
function success(wait = 0.68) {
  locked = true
  pins = []
  $('targets').replaceChildren()
  delay = wait
  $('answers').replaceChildren()
  $('task').textContent = ''
  chime()
}
function accepts(words) {
  const text = words.toLowerCase().replace(/[’']/g, '').trim()
  if (step.id === 'warn')
    return /\b(no|dont|do not|stop)\b/.test(text) || (/\bnet\b/.test(text) && !/\bopen\b/.test(text))
  if (/\b(dont|not|no)\b/.test(text)) return false
  return step.match.test(text)
}
function answer(words, oral) {
  if (!active() || locked) return
  resetMic()
  const text = step.options[step.correct]
  if (!(oral ? accepts(words) : words === text)) {
    showPhrases(buttons)
    tone(294, 0.55)
    say(step.role, step.retry, step.tip)
    $('task').textContent = oral ? '听到 “' + words + '”，再说一次或点选台词' : '听听提示，再选一次'
    return
  }
  say('player', text, '')
  success(readingTime('player', text))
  $('task').textContent = oral ? '奇奇说 “' + words + '”' : '和奇奇一起说'
}
function aim(x, y) {
  state.x = x
  state.y = y
  $('aim').style.left = x * 100 + '%'
  $('aim').style.top = y * 100 + '%'
}
function explore(x, y, press) {
  if (!active() || locked || driving()) return
  if (press) state.reach = { x, y }
  aim(x, y)
  const target = pick(state.art, x, y)
  const hit = target?.index ?? -1
  switch (state.id) {
    case 'wall':
      if (x < 0 || x >= 1 || y < 0.17 || y > 0.72) break
      swept.add(Math.floor(x * 3))
      $('task').textContent = '照亮左、中、右三片鱼群　' + swept.size + ' / 3'
      if (swept.size === 3) success()
      break
    case 'scan':
      if (hit === 2 && target.offset > 0.42) {
        state.net = true
        success(1.35)
      } else if (press) {
        if (hit === 2) $('task').textContent = '再往窗框边上移一点'
        else hint('light')
      }
      break
    case 'bubbles':
      if (hit === 1 && target.offset < 0.55) success()
      else if (press) hint('gap')
      break
    case 'find':
      if (!press || hit < 0) break
      if (hit === 2) success()
      else hint('tail')
      break
    case 'knock':
      if (!press || hit < 0) break
      tone([146, 988, 264][hit], 0.64, 0.19)
      if (hit === 1) success()
      else hint(hit === 0 ? 'window' : 'net')
      break
    case 'guess':
      if (!press) break
      if (target) success(0.28)
      else $('task').textContent = '找找巨鱼眼睛里的黄色亮点'
      break
    case 'friend':
      if (!press || hit < 0 || state.elapsed < 0.75) break
      if (hit === 1) success()
      else hint('photo')
      break
  }
}
$('sea').onpointerdown = (e) => {
  if (!active() || locked || driving()) return
  $('sea').setPointerCapture(e.pointerId)
  if ($('aim').hidden && !['photo', 'zoom', 'victory'].includes(state.art)) {
    drag = { x: e.clientX, y: e.clientY }
    return
  }
  explore(e.clientX / innerWidth, e.clientY / innerHeight, true)
}
function look(dx, dy) {
  state.pan = Math.max(-0.62, Math.min(0.62, state.pan + dx))
  state.tilt = Math.max(-0.36, Math.min(0.36, state.tilt + dy))
}
$('sea').onlostpointercapture = () => {
  drag = null
}
$('sea').onpointermove = (e) => {
  if (!active() || locked || driving()) return
  if (drag) {
    look((e.clientX - drag.x) * 0.0024, (e.clientY - drag.y) * 0.0024)
    drag = { x: e.clientX, y: e.clientY }
    return
  }
  if ($('aim').hidden) return
  if (e.buttons) explore(e.clientX / innerWidth, e.clientY / innerHeight, false)
  else aim(e.clientX / innerWidth, e.clientY / innerHeight)
}
function survey(dt) {
  const { roll, vertical: dy } = helm.read()
  const dx = -roll
  if (dx || dy) look(dx * dt, dy * dt)
  else if (!drag) {
    state.pan *= Math.exp(-dt * 1.43)
    state.tilt *= Math.exp(-dt * 1.43)
  }
}
$('chapter').onclick = () => {
  if (active()) modal('log')
}
$('notes').onclick = $('riverMap').onclick = (event) => {
  const row = event.target.closest('[data-evidence]')
  if (row) readNote(examples.indexOf(row.dataset.evidence))
}
$('pause').onclick = pause
$('resume').onclick = resume
$('restart').onclick = start
$('continue').onclick = closeMap
$('repeat').onclick = () => {
  if (audio.muted) unmute()
  else repeat()
}
$('retell').onclick = () => {
  if (audio.muted) unmute()
  else speakStory()
}
$('translate').onclick = () => {
  $('story').querySelector('p').hidden = false
  mapTime = Math.max(mapTime, 4)
}
$('translateLine').onclick = () => {
  $('hint').textContent = caption.zh
  if (delay > 0) delay = Math.max(delay, 4)
}
$('sound').onclick = () => {
  mute()
  resetMic()
  $('sound').innerHTML = icon(audio.muted ? 'mute' : 'sound')
  if (!audio.muted && active()) repeat()
  if (!audio.muted && !paused && overlay === 'intro') speakStory()
}
$('full').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen().catch(() => {})
}
$('challenge').onclick = () => {
  challenge = !challenge
  $('challenge').setAttribute('aria-pressed', challenge)
  $('challenge').textContent = challenge ? '英语挑战 · 按需看中文' : '英语配音 · 切换挑战'
}
$('play').onclick = start
window.addEventListener('blur', resetControls)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Escape') return paused ? resume() : overlay === 'log' ? closeMap() : pause()
  if (e.code === 'Enter' || e.code === 'Space') {
    if (e.target.matches('#challenge, #translate, #translateLine, [data-evidence], a')) return
    e.preventDefault()
    if (paused) return resume()
    if (!started()) return $('play').click()
    if (overlay) return closeMap()
    if ($('prompt')) return showPhrases(buttons)
    if (buttons.length) return buttons.find((b) => b.isConnected && !b.hidden)?.click()
    if (!driving()) explore(state.x, state.y, true)
    return
  }
  if (paused) return
  if (overlay === 'intro' && e.code === 'KeyR') return $('retell').click()
  if (!active()) return
  if (e.code === 'KeyQ') return modal('log')
  if (e.code === 'KeyR') return $('repeat').click()
  if (e.code === 'KeyM') return $('microphone')?.click()
  if (/^Digit[1-9]$/.test(e.code)) {
    const i = Number(e.key) - 1
    if (buttons.length) return buttons.filter((b) => b.isConnected && !b.hidden)[i]?.click()
    if (i < 3 && step.task) {
      const x = state.id === 'scan' ? [0.13, 0.42, 0.87] : [0.21, 0.5, 0.79]
      explore(x[i], 0.42, true)
    }
    return
  }
  helm.keys.add(e.code)
})
function drive(dt) {
  const ride = state.ride
  const { forward, steering } = helm.read()
  $('forward').classList.toggle('moving', forward)
  $('left').classList.toggle('held', steering < 0)
  $('right').classList.toggle('held', steering > 0)
  $('forward').textContent = forward ? '松开停车' : '按住前进'
  state.steering = steering
  const call = ride.update(dt, forward, steering)
  rideWind(forward && !ride.blocked)
  $('place').textContent = '距出口 ' + Math.ceil(finish - ride.distance) + ' 米'
  if (ride.next) $('rings').children[ride.next - 1].classList.add('lit')
  if (call !== null) {
    say('finn', ...calls[call])
    if (call !== 3) chime()
  }
  $('task').textContent = ride.blocked
    ? '先左右掌舵对准发光缺口，再前进'
    : navigator.maxTouchPoints > 0
      ? '按住前进，左右拖动掌舵 · 松开停车'
      : '按住 W 或 ↑ 前进，A / D 掌舵 · 松开停车'
  if (ride.distance >= finish) {
    rideMusic(false)
    next()
  }
}
window.__dive = () => ({
  id: state.id,
  chapter,
  completed,
  overlay: paused ? 'pause' : overlay,
  locked,
  challenge,
  actor: audio.actor,
  ride: { ...state.ride },
})
drawReady
  .then((world) => {
    pick = world.pick
    atlas = createAtlas(world.renderer, world.actors, seaAtlas)
    let last = 0
    function frame(now) {
      const dt = Math.min(0.1, (now - last) * 0.001)
      last = now
      if (paused) {
        requestAnimationFrame(frame)
        return
      }
      state.clock += dt
      if (overlay === 'intro') {
        mapTime -= dt
        if (mapTime <= 0) closeMap()
      }
      if (active()) {
        if (!driving()) survey(dt)
        state.elapsed += dt
        if (delay > 0) {
          delay -= dt
          if (delay <= 0) next()
        } else if (driving()) drive(dt)
      }
      if (!overlay || overlay === 'intro' || overlay === 'end') world.draw(state, dt)
      if (active())
        pins.forEach((pin, i) => {
          const { x, y } = world.cluePoint(state.art, i)
          pin.x = x
          pin.y = y
          pin.node.hidden = state.id === 'friend' && state.elapsed < 0.85
          pin.node.style.left = x * 100 + '%'
          pin.node.style.top = (y + 0.195) * 100 + '%'
        })
      if (state.id === 'last' && !keepsake) {
        keepsake = document.createElement('canvas')
        keepsake.width = 480
        keepsake.height = Math.round((480 * innerHeight) / innerWidth)
        keepsake.setAttribute('aria-label', '万尾归海合照')
        keepsake.getContext('2d').drawImage($('sea'), 0, 0, keepsake.width, keepsake.height)
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
    $('play').disabled = false
    $('play').innerHTML = icon('play') + '开始冒险'
  })
  .catch((err) => {
    $('play').textContent = '载入失败，请检查 WebGL 2 后刷新'
    console.error(err)
  })
