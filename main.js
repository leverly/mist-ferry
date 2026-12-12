import * as T from 'three'
import { makeWorld } from './world.js'
import { icon } from './icons.js'
import { missions, stages, calls, cast, symbols } from './lesson.js'
import { createAtlas, chart, progress } from './atlas.js'
import { Voyage, lanes } from './voyage.js'
import {
  audio,
  startMusic,
  rideMusic,
  rideWind,
  pauseSound,
  stopVoice,
  mute,
  speak,
  speakSeq,
  listen,
  tone,
  chime,
  readingTime,
} from './sound.js'

const $ = (id) => document.getElementById(id)
if (!$('lake').getContext('webgl2', { antialias: true, alpha: false })) {
  $('play').textContent = '需要开启 WebGL 2'
  document.querySelector('#cover p').textContent = '请在新版 Safari 或 Chrome 中打开并启用硬件加速'
  throw new Error('WebGL 2 unavailable')
}
const world = makeWorld($('lake'))
const voyage = new Voyage(world)
const params = new URLSearchParams(location.search)
const entry = params.has('ride') ? 'glide' : params.has('finale') ? 'festival' : null
createAtlas(world)
let actor,
  mapMode,
  mapTime,
  completed = 0
let index = -1,
  paused = false,
  locked = false,
  deadline = 0,
  action,
  drag
let pins = [],
  buttons = [],
  spoken = '',
  wrongCount = 0
const keys = new Set()
const pointers = new Map()
const clamp = T.MathUtils.clamp
for (const key of ['badge', 'full', 'sound', 'pause']) $(key).innerHTML = icon(key)
$('repeat').innerHTML = icon('sound')
$('full').hidden = !document.fullscreenEnabled
$('full').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen().catch(() => {})
}
$('sound').onclick = () => {
  mute()
  $('sound').innerHTML = icon(audio.muted ? 'mute' : 'sound')
  if (!audio.muted && !paused && index >= 0) {
    if (mapMode === 'intro') narrate()
    else if (!mapMode) replay()
  }
  resetMic()
}
$('repeat').onclick = () => {
  if (audio.muted) $('sound').click()
  else replay()
  resetMic()
}
const narratorZh = new Map()
for (const mission of missions) narratorZh.set(mission.story, mission.zh)
for (const step of stages) {
  if (step.speaker === 'narrator') narratorZh.set(step.line, step.hint)
}
let challenge = false
$('challenge').onclick = () => {
  challenge = !challenge
  $('challenge').setAttribute('aria-pressed', challenge)
  $('challenge').textContent = challenge ? '英语挑战 · 中文按需听' : '双语旁白 · 切换挑战'
}
$('translate').onclick = $('translateLine').onclick = () => {
  if (audio.muted) $('sound').click()
  const text = mapMode ? missions[completed].zh : narratorZh.get(spoken)
  if (!text) return
  const duration = readingTime('narratorZh', text) + 1
  if (mapMode) {
    mapTime = duration
    $('story').querySelector('p').hidden = false
  } else {
    deadline = Math.max(deadline, voyage.elapsed + duration)
    hint(text)
  }
  speak(text, 'narratorZh')
}
function speakRole(text, role) {
  const zh = !challenge && narratorZh.get(text)
  if (role === 'narrator' && zh) speakSeq([[text, role], [zh, 'narratorZh']])
  else speak(text, role)
}
function speechTime(role, text) {
  const zh = !challenge && narratorZh.get(text)
  return readingTime(role, text) + (role === 'narrator' && zh ? readingTime('narratorZh', zh) : 0)
}
function replay() {
  if (locked && action === next) deadline = Math.max(deadline, voyage.elapsed + speechTime(actor, spoken))
  speakRole(spoken, actor)
}
function line(text, role = voyage.step.speaker) {
  spoken = text
  actor = role
  $('speaker').textContent = cast[role]
  $('speech').textContent = text
  speakRole(text, role)
}
function hint(text) {
  $('hint').textContent = text
}
function later(delay, callback) {
  locked = true
  deadline = voyage.elapsed + delay
  action = callback
}
function marker(data, fn) {
  const [label, x, y, z, glyph] = data
  const node = document.createElement('div')
  node.className = 'pin'
  const btn = document.createElement('button')
  btn.innerHTML = icon(glyph || 'find')
  btn.setAttribute('aria-label', label || '查看这里')
  node.append(btn)
  if (label) {
    const tag = document.createElement('span')
    tag.textContent = label
    node.append(tag)
  }
  $('targets').append(node)
  btn.onclick = () => {
    if (locked || paused || btn.disabled) return
    const rect = btn.getBoundingClientRect()
    voyage.lookout.reach((rect.x * 2 + rect.width) / innerWidth - 1, 1 - (rect.y * 2 + rect.height) / innerHeight, voyage.time)
    fn(node)
  }
  pins.push({ node, point: new T.Vector3(x, y, z), anchor: voyage.step.crank ? world.winch : null })
  buttons.push(btn)
}
function resetMic() {
  const mic = $('microphone')
  if (mic) {
    mic.classList.remove('live')
    mic.innerHTML = icon('mic') + '说英语'
  }
}
function showPhrases() {
  $('prompt')?.remove()
  for (const btn of buttons) btn.hidden = false
}
function answer(words, oral) {
  if (locked || paused) return
  const step = voyage.step
  resetMic()
  if (step.accept.test(words)) {
    chime()
    hint(oral ? '奇奇说 “' + words + '”' : '和奇奇一起说')
    if (!oral) line(words, 'player')
    else {
      $('speech').textContent = words
      $('speaker').textContent = cast.player
    }
    const complete = step.detail?.test(words)
    later(oral ? 1.35 : Math.max(1.6, speechTime(actor, spoken)), complete ? () => enter(index + 2) : next)
  } else {
    wrongCount++
    showPhrases()
    tone(294, 0.55)
    line(step.retry || step.line)
    hint(
      oral ? '听到 “' + words + '”，再说一次或点选台词' : wrongCount > 1 ? '听听提示，再选一次' : step.hint,
    )
  }
}
function respond(step) {
  if (audio.voice) {
    const mic = document.createElement('button')
    mic.id = 'microphone'
    mic.className = 'mic'
    $('answers').append(mic)
    resetMic()
    mic.onclick = () => {
      if (locked) return
      if (audio.listening) {
        stopVoice()
        resetMic()
        hint(step.hint)
        return
      }
      mic.classList.add('live')
      mic.innerHTML = icon('mic') + '正在听'
      hint('请用英语说，轻点可取消')
      listen(
        (words) => answer(words, true),
        () => {
          showPhrases()
          hint('没有听清，可以再试一次或点选台词')
          resetMic()
        },
      )
    }
  }
  const hideChoices = audio.voice && (step.part === 4 || step.independent || challenge)
  if (hideChoices) {
    const prompt = document.createElement('button')
    prompt.id = 'prompt'
    prompt.className = 'prompt'
    prompt.textContent = '给我提示'
    prompt.onclick = showPhrases
    $('answers').append(prompt)
  }
  for (const phrase of step.say) {
    const btn = document.createElement('button')
    btn.hidden = hideChoices
    btn.textContent = phrase
    $('answers').append(btn)
    btn.onclick = () => answer(phrase, false)
    buttons.push(btn)
  }
}
function sequence(step) {
  const colors = step.id === 'sparks'
  const choices = colors ? ['red', 'blue', 'gold'] : ['sun', 'moon', 'star']
  for (const key of choices) {
    const btn = document.createElement('button')
    btn.dataset.symbol = key
    btn.innerHTML = (colors ? '<i></i>' : icon(key)) + key
    $('answers').append(btn)
    buttons.push(btn)
    btn.onclick = () => {
      if (locked || paused || btn.disabled) return
      if (step.sequence[voyage.progress] !== key) {
        tone(294, 0.55)
        line(step.retry)
        hint('已经点亮的会保留，听一听接下来是哪一个')
        return
      }
      btn.disabled = true
      voyage.lookout.reach((voyage.progress - 1) * 0.32, -0.02, voyage.time)
      if (step.id === 'count') world.tickets[symbols.indexOf(key)].visible = false
      if (colors) voyage.flash = 1
      line(calls[step.id][voyage.progress])
      voyage.progress++
      tone(440 + 110 * voyage.progress)
      hint(step.hint + '　' + voyage.progress + ' / 3')
      later(speechTime(actor, spoken), voyage.progress === step.sequence.length ? next : () => {})
    }
  }
}
function pinsForStep(step) {
  if (step.hop) {
    for (let i = 0; i < 2; i++)
      marker(['上船', -2.81 + i * 1.29, 0.8, -17.54, 'hand'], (node) => {
        if (i !== voyage.progress) {
          hint('先接左边的兔子')
          return
        }
        node.remove()
        chime()
        voyage.progress++
        line(calls.hop[i])
        later(1.85, i ? next : () => {})
      })
  }
  if (step.target)
    marker(step.target, (node) => {
      stopVoice()
      if (step.signal || step.crank) {
        voyage.progress++
        const total = voyage.progress
        tone(342 + total * 80, 0.7)
        if (step.signal) voyage.flash = 1
        else line(calls.crank[total - 1])
        hint(step.hint + '　' + total + ' / 3')
        later(step.signal ? 0.72 : 1.83, total === 3 ? next : () => {})
        if (total === 3) node.remove()
      } else {
        chime()
        later(0.49, next)
      }
    })
  for (const [x, y, z, retry] of step.wrong || [])
    marker(['', x, y, z], (node) => {
      node.remove()
      line(retry)
      tone(330)
    })
}
function narrate() {
  const { story } = missions[completed]
  mapTime = speechTime('narrator', story) + 1
  speakRole(story, 'narrator')
}
function openMap(mode) {
  mapMode = mode
  release()
  stopVoice()
  if (voyage.step.id === 'glide') pauseSound()
  resetMic()
  $('game').hidden = true
  $('chapter').hidden = true
  $('pause').hidden = mode === 'end'
  chart(Math.min(completed, 5), completed, mode === 'review')
  $('translate').hidden = !challenge || mode !== 'intro'
  $('story').querySelector('p').hidden = !$('translate').hidden
  if (mode === 'intro') narrate()
  if (mode === 'end') {
    $('goal').textContent = '六站全亮，平安返航！'
    $('story').querySelector('strong').textContent = 'Everyone’s home, Captain!'
    $('story').querySelector('p').textContent = '返航点亮 ' + voyage.ride.score + ' / 4 道光环　·　下一集《逆行的红车厢》'
    $('retell').hidden = true
    $('continue').textContent = '再玩一次'
  }
}
function closeMap() {
  const mode = mapMode
  mapMode = null
  $('atlas').hidden = true
  $('game').hidden = $('chapter').hidden = false
  if (mode === 'end') return start()
  if (voyage.step.id === 'glide') startMusic()
  if (mode === 'intro') enter(index, false)
  else replay()
}
$('chapter').onclick = () => openMap('review')
$('notes').onclick = (event) => {
  const button = event.target.closest('[data-evidence]')
  if (!button || paused) return
  const step = stages.find((step) => step.id === button.dataset.evidence)
  if (audio.muted) $('sound').click()
  if (voyage.step.id === 'glide') startMusic()
  speak(step.line, step.speaker)
}
$('continue').onclick = closeMap
$('retell').onclick = () => {
  if (audio.muted) $('sound').click()
  else narrate()
}
function enter(i, introduce = true) {
  index = i
  release()
  stopVoice()
  const step = stages[i]
  if (step.id === 'end') {
    voyage.enter(step)
    locked = false
    openMap('end')
    chime()
    return
  }
  if (introduce && (!i || stages[i - 1].part !== step.part)) {
    completed = step.part
    if (i) chime()
    openMap('intro')
    return
  }
  if (step.id === 'festival') completed = 6
  voyage.enter(step)
  deadline = 0
  action = null
  locked = false
  pins = []
  buttons = []
  wrongCount = 0
  $('targets').replaceChildren()
  $('answers').replaceChildren()
  $('scope').hidden = !['close', 'bridge'].includes(step.shot)
  const riding = step.id === 'glide'
  $('steer').hidden = !step.drive && !riding
  $('steer').classList.toggle('riding', riding)
  $('forward').hidden = !riding
  $('rings').hidden = !riding
  $('teaser').hidden = !step.teaser
  $('teaser').querySelector('h2').hidden = step.id !== 'preview'
  if (riding) {
    $('rings').innerHTML = icon('star').repeat(calls.glide.length)
    rideMusic(true)
  }
  if (step.id === 'home') {
    rideMusic(false)
    chime()
    for (const hz of [370, 466, 554]) tone(hz, 1.65, 0.057, 4.25, hz * 1.04)
  }
  if (step.id === 'express') {
    for (const hz of [370, 466, 554]) tone(hz, 1.4, 0.052, 2.6, hz * 0.97)
  }
  if (step.id === 'runaway') tone(880, 0.95, 0.09, 0, 220)
  if (step.id === 'preview') [440, 554, 659, 988].forEach((hz, i) => tone(hz, 2.4, 0.09, i * 0.17))
  progress(step.part, completed)
  if (riding) updateDistance()
  if (step.id === 'home' || step.teaser) $('place').textContent = '月牙港 · 航海日志'
  line(step.line)
  $('translateLine').hidden = !challenge || step.speaker !== 'narrator'
  hint($('translateLine').hidden ? step.hint : '')
  if (riding && matchMedia('(pointer: coarse)').matches) hint('按住「前进」左右拖动掌舵，也可以用另一只手按方向键')
  if (step.id === 'home') hint(step.hint + '　·　光环 ' + voyage.ride.score + ' / 4')
  if (step.say) respond(step)
  if (step.sequence) sequence(step)
  pinsForStep(step)
  if (step.id === 'look') tone(510, 0.48, 0.17, 0.24, 114)
  if (step.id === 'pass') {
    for (const delay of [4.6, 4.91, 5.36]) tone(816, 0.24, 0.14, delay, 357)
  }
  if (step.id === 'festival') for (let i = 0; i < 8; i++) tone(294 * 2 ** (i / 5), 2.5, 0.11, i * 0.34)
  if (step.auto) later(Math.max(step.auto, speechTime(actor, spoken)), next)
  else later(Math.max(1.23, voyage.duration), () => {})
}
function next() {
  enter(index + 1)
}
function start(firstStep = null) {
  paused = false
  mapMode = null
  $('atlas').hidden = true
  $('overlay').hidden = $('cover').hidden = $('brand').hidden = true
  $('game').hidden = $('pause').hidden = $('chapter').hidden = false
  document.body.classList.add('playing')
  voyage.reset()
  startMusic()
  rideMusic(false)
  if (firstStep) {
    completed = 6
    world.tickets.forEach((ticket) => (ticket.visible = false))
    voyage.lid = 1
    voyage.boarding.fill(1)
    enter(stages.findIndex((step) => step.id === firstStep), false)
  } else enter(0)
}
function updateDistance() {
  const label = '距月牙港 ' + voyage.ride.remaining + ' 米'
  if ($('place').textContent !== label) $('place').textContent = label
}
function setForward(active) {
  if (voyage.forward === active) return
  voyage.forward = active
  rideWind(active)
  $('forward').classList.toggle('moving', active)
  $('forward').textContent = active ? '松开停车' : '按住前进'
}
function release() {
  drag = null
  keys.clear()
  pointers.clear()
  voyage.steering = 0
  setForward(false)
  $('left').classList.remove('held')
  $('right').classList.remove('held')
}
function pause() {
  if (index < 0 || paused || mapMode === 'end') return
  paused = true
  release()
  pauseSound()
  resetMic()
  $('overlay').hidden = false
  $('heading').textContent = '航行暂停'
  $('message').textContent = voyage.step.id === 'glide'
    ? '按住「前进」或 W / ↑ 开船，松开停车。按左右箭头或 A / D 掌舵。'
    : '拖动画面看四周，点发光圆圈探索。点击左上角航海日志重听线索。'
}
function resume() {
  if (!paused || voyage.step.id === 'end') return
  paused = false
  $('overlay').hidden = true
  startMusic()
  if (mapMode === 'intro') narrate()
  else if (!mapMode) replay()
}
$('pause').onclick = () => pause()
$('resume').onclick = resume
$('restart').onclick = () => start()
$('play').innerHTML = icon('play') + (entry === 'glide' ? '掌舵返航' : entry ? '从灯会开始' : '开始冒险')
if (entry) document.querySelector('#cover p').textContent = '极速返航　·　下一集预告'
$('play').disabled = false
$('play').onclick = () => start(entry)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('blur', release)
for (const id of ['left', 'right', 'forward']) {
  const control = $(id)
  control.onpointerdown = (e) => {
    if (paused || mapMode || e.button !== 0) return
    control.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { id, startX: e.clientX, turn: 0 })
  }
  control.onpointerup = control.onpointercancel = control.onlostpointercapture = (e) => pointers.delete(e.pointerId)
}
$('forward').onpointermove = (e) => {
  const pointer = pointers.get(e.pointerId)
  if (!pointer) return
  const dx = e.clientX - pointer.startX
  pointer.turn = Math.abs(dx) < 16 ? 0 : clamp(dx / 55, -1, 1)
}
$('lake').onpointerdown = (e) => {
  if (paused || mapMode || index < 0) return
  $('lake').setPointerCapture(e.pointerId)
  drag = { x: e.clientX, y: e.clientY }
}
function look(dx, dy) {
  const gain = world.camera.fov / 55
  voyage.pan = clamp(voyage.pan + dx * gain, -0.62 * gain, 0.62 * gain)
  voyage.tilt = clamp(voyage.tilt + dy * gain, -0.36 * gain, 0.36 * gain)
}
$('lake').onpointermove = (e) => {
  if (!drag) return
  look((e.clientX - drag.x) * 0.0024, (e.clientY - drag.y) * 0.0024)
  drag = { x: e.clientX, y: e.clientY }
}
$('lake').onlostpointercapture = () => (drag = null)
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.target.matches('#challenge, #translate, #translateLine, [data-evidence]') && ['Enter', 'Space'].includes(e.code)) return
  if (e.code === 'Escape') return paused ? resume() : mapMode === 'review' ? closeMap() : pause()
  if (!paused && mapMode) {
    if (['Enter', 'Space'].includes(e.code)) {
      e.preventDefault()
      closeMap()
    } else if (e.code === 'KeyR' && mapMode === 'intro') $('retell').click()
    return
  }
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault()
    if (index < 0) return start(entry)
    if (paused) return resume()
    if ($('prompt')) return showPhrases()
    return buttons.find((btn) => btn.isConnected && !btn.hidden && !btn.disabled)?.click()
  }
  if (paused || index < 0) return
  if (e.code === 'KeyQ') {
    e.preventDefault()
    openMap('review')
    return
  }
  if (e.code === 'KeyR') $('repeat').click()
  if (e.code === 'KeyM') $('microphone')?.click()
  if (/^Digit[1-9]$/.test(e.code))
    buttons.filter((btn) => btn.isConnected && !btn.hidden)[Number(e.key) - 1]?.click()
  keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
let gamepadIndex = null
window.addEventListener('gamepadconnected', (e) => {
  gamepadIndex = e.gamepad.index
})
window.addEventListener('gamepaddisconnected', () => {
  gamepadIndex = null
  release()
})
function controls(dt) {
  const pad = gamepadIndex === null ? null : navigator.getGamepads()[gamepadIndex]
  const horizontal =
    (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)
  const vertical = Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))
  const roll = pad && Math.abs(pad.axes[0]) > 0.18 ? pad.axes[0] : horizontal
  if (voyage.step.drive || voyage.step.id === 'glide') {
    let forward = keys.has('KeyW') || keys.has('ArrowUp') || !!pad?.buttons[7]?.pressed
    let turn = 0
    let dragTurn = 0
    for (const pointer of pointers.values()) {
      if (pointer.id === 'forward') {
        forward = true
        dragTurn = pointer.turn
      } else turn += pointer.id === 'left' ? -1 : 1
    }
    voyage.steering = clamp(turn || roll || dragTurn, -1, 1)
    if (voyage.step.id === 'glide') {
      setForward(forward)
      $('left').classList.toggle('held', voyage.steering < 0)
      $('right').classList.toggle('held', voyage.steering > 0)
    }
  } else look(-roll * dt, vertical * dt)
  if (!drag && !roll && !vertical) {
    voyage.pan *= Math.exp(-dt * 1.43)
    voyage.tilt *= Math.exp(-dt * 1.43)
  }
}
const ndc = new T.Vector3()
function project() {
  const bottom = innerHeight - $('panel').offsetHeight - innerHeight * 0.04 - 45
  for (const { node, point, anchor } of pins) {
    if (anchor) anchor.getWorldPosition(point)
    ndc.copy(point).project(world.camera)
    const x = ((ndc.x + 1) * innerWidth) / 2
    const y = ((1 - ndc.y) * innerHeight) / 2
    node.style.left = clamp(x, 46, innerWidth - 46) + 'px'
    node.style.top = clamp(y, 88, bottom) + 'px'
    node.style.visibility = voyage.elapsed < voyage.duration * 0.88 ? 'hidden' : 'visible'
  }
}
let last = performance.now()
function loop(now) {
  const dt = Math.min(0.2, (now - last) / 1000)
  last = now
  if (!paused && mapMode === 'intro') {
    mapTime -= dt
    if (mapTime <= 0) closeMap()
  } else if (!paused && !mapMode) {
    controls(dt)
    const event = voyage.update(dt)
    if (event === 'arrived') next()
    if (event === 'boost' || event === 'miss') {
      const i = voyage.ride.next - 1
      $('rings').children[i].classList.add(event === 'boost' ? 'lit' : 'miss')
      if (event === 'boost') {
        tone(392, 0.65, 0.12, 0, 1175)
        chime()
      }
      line(calls.glide[i])
      hint(['向右穿过光环', '急转向左', '回到河道中央', '抓紧！大浪来了！'][i])
    }
    if (event === 'splash') {
      tone(180, 0.8, 0.25, 0, 42)
      hint('平稳着水！月牙港就在前面')
    }
    if (event === 'gate') {
      chime()
      line(calls.drive[voyage.leg - 1])
      hint('跟随鸭群　' + voyage.leg + ' / 5')
    }
    if (action && voyage.elapsed >= deadline) {
      const callback = action
      action = null
      locked = false
      callback()
    }
    if (index >= 0) {
      const { cut, elapsed, duration, step, leg } = voyage
      const fade = cut && elapsed < duration ? Math.sin((Math.PI * elapsed) / duration) ** 2 : 0
      $('mist').style.opacity = step.id === 'home' ? Math.max(0, 1 - elapsed * 1.7) : fade
      if (step.drive || step.id === 'glide') {
        if (step.id === 'glide') updateDistance()
        const dx = step.drive ? lanes[leg] - world.hull.position.x : voyage.ride.target - voyage.ride.x
        $('left').classList.toggle('guide', dx < -0.97)
        $('right').classList.toggle('guide', dx > 0.97)
      }
      project()
      $('answers').style.visibility = locked && voyage.elapsed < 1.2 ? 'hidden' : 'visible'
    }
  }
  requestAnimationFrame(loop)
}
window.__game = () => ({
  id: voyage.step.id,
  mapMode,
  completed,
  actor: audio.actor,
  elapsed: voyage.elapsed,
  locked,
  paused,
  leg: voyage.leg,
  x: world.hull.position.x,
  z: world.hull.position.z,
  progress: voyage.progress,
  ride: voyage.step.id === 'glide' && {
    x: voyage.ride.x, next: voyage.ride.next, distance: voyage.ride.distance, score: voyage.ride.score,
  },
  calls: world.renderer.info.render.calls,
  triangles: world.renderer.info.render.triangles,
})
if (params.has('autostart')) start(entry)
requestAnimationFrame(loop)
