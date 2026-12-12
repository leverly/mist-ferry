import { MathUtils } from 'three'
import { icon } from './icons.js'
import { audio, listen, stopVoice } from './sound.js'

const $ = (id) => document.getElementById(id)
const clamp = MathUtils.clamp

// Close-ups use their authored camera, then restore the player's choice.
export function viewControl(setFollow) {
  const button = document.createElement('button')
  button.id = 'view'
  button.hidden = true
  button.setAttribute('aria-keyshortcuts', 'V')
  $('sound').before(button)
  let follow = true
  function refresh() {
    const enabled = follow && !button.hidden
    button.innerHTML = icon('camera') + '<span>' + (follow ? '第三人称' : '第一人称') + '</span>'
    button.title = (follow ? '切换到第一人称' : '切换到第三人称') + ' (V)'
    button.setAttribute('aria-label', button.title)
    $('game').classList.toggle('following', enabled)
    setFollow(enabled)
  }
  button.onclick = () => {
    follow = !follow
    refresh()
    button.blur()
  }
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyV' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
    if (!button.hidden && !$('game').hidden && $('overlay').hidden) button.click()
  })
  return (available) => {
    button.hidden = !available
    refresh()
  }
}

export function createPin(label, glyph = 'find') {
  const node = document.createElement('div')
  node.className = 'pin'
  const btn = document.createElement('button')
  btn.innerHTML = icon(glyph)
  btn.setAttribute('aria-label', label || '查看这里')
  node.append(btn)
  if (label) {
    const tag = document.createElement('span')
    tag.textContent = label
    node.append(tag)
  }
  $('targets').append(node)
  return { node, btn }
}

export function resetMic() {
  const mic = $('microphone')
  if (mic) {
    mic.classList.remove('live')
    mic.innerHTML = icon('mic') + '说英语'
  }
}
export function showPhrases(buttons) {
  $('prompt')?.remove()
  for (const btn of buttons) btn.hidden = false
}
export function respond({ phrases, independent, hint, answer, canAnswer }) {
  const buttons = []
  if (audio.voice) {
    const mic = document.createElement('button')
    mic.id = 'microphone'
    mic.className = 'mic'
    $('answers').append(mic)
    resetMic()
    mic.onclick = () => {
      if (!canAnswer()) return
      if (audio.listening) {
        stopVoice()
        resetMic()
        hint('')
        return
      }
      mic.classList.add('live')
      mic.innerHTML = icon('mic') + '正在听'
      hint('请用英语说，轻点可取消')
      listen(
        (words) => answer(words, true),
        () => {
          showPhrases(buttons)
          hint('没有听清，可以再试一次或点选台词')
          resetMic()
        },
      )
    }
  }
  const hideChoices = audio.voice && independent
  if (hideChoices) {
    const prompt = document.createElement('button')
    prompt.id = 'prompt'
    prompt.className = 'prompt'
    prompt.textContent = '给我提示'
    prompt.onclick = () => showPhrases(buttons)
    $('answers').append(prompt)
  }
  for (const phrase of phrases) {
    const btn = document.createElement('button')
    btn.hidden = hideChoices
    btn.textContent = phrase
    $('answers').append(btn)
    btn.onclick = () => answer(phrase, false)
    buttons.push(btn)
  }
  return buttons
}

export function helmControls(canSteer, release) {
  const keys = new Set()
  const pointers = new Map()
  for (const id of ['left', 'right', 'forward']) {
    const control = $(id)
    control.onpointerdown = (e) => {
      if (!canSteer() || e.button !== 0) return
      control.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { id, startX: e.clientX, turn: 0 })
    }
    control.onpointerup =
      control.onpointercancel =
      control.onlostpointercapture =
        (e) => pointers.delete(e.pointerId)
  }
  $('forward').onpointermove = (e) => {
    const pointer = pointers.get(e.pointerId)
    if (!pointer) return
    const dx = e.clientX - pointer.startX
    pointer.turn = Math.abs(dx) < 16 ? 0 : clamp(dx / 55, -1, 1)
  }
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  let gamepadIndex = null
  window.addEventListener('gamepadconnected', (e) => {
    gamepadIndex = e.gamepad.index
  })
  window.addEventListener('gamepaddisconnected', () => {
    gamepadIndex = null
    release()
  })
  function read() {
    const pad = gamepadIndex === null ? null : navigator.getGamepads()[gamepadIndex]
    const horizontal =
      (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
      (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)
    const vertical = Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))
    const roll = pad && Math.abs(pad.axes[0]) > 0.18 ? pad.axes[0] : horizontal
    let forward = keys.has('KeyW') || keys.has('ArrowUp') || !!pad?.buttons[7]?.pressed
    let turn = 0
    let dragTurn = 0
    for (const pointer of pointers.values()) {
      if (pointer.id === 'forward') {
        forward = true
        dragTurn = pointer.turn
      } else turn += pointer.id === 'left' ? -1 : 1
    }
    const steering = clamp(turn || roll || dragTurn, -1, 1)

    return { forward, steering, roll, vertical }
  }
  function clear() {
    keys.clear()
    pointers.clear()
    $('left').classList.remove('held')
    $('right').classList.remove('held')
  }
  return { keys, read, clear }
}
