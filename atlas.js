import * as T from 'three'
import { cast, speakerName } from './cast.js'
import { icon } from './icons.js'

const $ = (id) => document.getElementById(id)
const routeY = (x) => 105 + 39 * Math.cos(((x - 80) * Math.PI) / 148)

// Render small portraits from the same meshes as the speaking cast.
function portraits(renderer, actors) {
  const studio = new T.Scene()
  const cam = new T.PerspectiveCamera(37, 1, 0.05, 12)
  const key = new T.DirectionalLight('#ffe6cb', 2.4)
  key.position.set(-2, 3, 4)
  studio.add(new T.HemisphereLight('#ffe6c9', '#baa6cd', 1.98), key)
  studio.background = new T.Color('#549794')
  const original = renderer.getSize(new T.Vector2())
  renderer.setSize(158, 158, false)
  for (const [id, actor] of Object.entries(actors)) {
    const model = actor.root.clone()
    model.visible = true
    model.position.set(0, 0, 0)
    model.rotation.set(0, 0.1, 0)
    model.scale.setScalar(1)
    studio.add(model)
    const bunny = id === 'dot' || id === 'pip'
    cam.position.set(0, bunny ? 2.31 : 2.16, bunny ? 4.42 : 3.98)
    if (id === 'player') cam.position.set(0, 1.94, 2.91)
    if (id === 'finn') cam.position.set(0, 2.15, 3.15)
    if (id === 'luna') {
      cam.position.set(0, 0, 3.55)
      model.rotation.y = 0.72
    }
    renderer.render(studio, cam)
    const badge = document.createElement('div')
    const img = new Image()
    img.src = renderer.domElement.toDataURL()
    badge.title = speakerName(id) + '　' + cast[id].profile
    img.alt = ''
    const label = document.createElement('span')
    label.textContent = cast[id].name
    badge.append(img, label, cast[id].english)
    $('friends').append(badge)
    studio.remove(model)
  }
  renderer.setSize(original.x, original.y, false)
}

function paintChart(done, underwater) {
  const ctx = $('riverMap').querySelector('canvas').getContext('2d')
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  const sky = ctx.createLinearGradient(0, 0, 0, 210)
  sky.addColorStop(0, '#34586a')
  sky.addColorStop(1, '#152f44')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 900, 210)
  for (let i = 0; i < 128; i++) {
    const x = (i * 97) % 900,
      y = (i * i * 71) % 210
    if (Math.abs(y - routeY(x)) < 52) continue
    const r = 4 + 7 * (Math.sin(i) + 1)
    if (underwater) {
      ctx.strokeStyle = '#7bd8e455'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(x, y, r * 0.54, 0, 2 * Math.PI)
      ctx.stroke()
      continue
    }
    ctx.fillStyle = i % 3 ? '#204756' : '#1b3a4d'
    for (const offset of [0, 6]) {
      ctx.beginPath()
      ctx.moveTo(x - r * 0.6, y + offset)
      ctx.lineTo(x, y + offset - r * 1.47)
      ctx.lineTo(x + r * 0.6, y + offset)
      ctx.fill()
    }
  }
  const path = new Path2D()
  for (let x = 0; x <= 900; x += 2) path.lineTo(x, routeY(x))
  for (const [color, width] of [
    ['#142f40', 99],
    ['#558e89', 91],
    ['#256e7f', 85],
    ['#1b596f', 55],
  ]) {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke(path)
  }
  ctx.lineWidth = 3
  ctx.strokeStyle = '#bbdfdb'
  ctx.setLineDash([5, 8])
  ctx.stroke(path)
  ctx.setLineDash([])
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, done >= 6 ? 900 : 80 + 148 * done, 210)
  ctx.clip()
  ctx.strokeStyle = '#ffe5a1'
  ctx.shadowColor = '#ffc03c'
  ctx.shadowBlur = 16
  ctx.stroke(path)
  ctx.restore()
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = i % 2 ? '#ffedb5' : '#96e1dc'
    ctx.beginPath()
    ctx.arc((i * 137) % 900, (i * 53) % 210, (i % 3) * 0.67, 0, 2 * Math.PI)
    ctx.fill()
  }
}

export function createAtlas(renderer, actors, { missions, landmarks, unlockAt, underwater = false }) {
  portraits(renderer, actors)
  $('compass').innerHTML = icon('badge')
  $('retell').innerHTML = icon('sound')
  missions.forEach((mission, i) => {
    const stop = document.createElement('button')
    stop.className = 'stop'
    const x = 80 + 148 * i
    stop.style.left = x / 9 + '%'
    stop.style.top = routeY(x) / 2.1 + '%'
    const label = document.createElement('span')
    label.textContent = mission.place
    stop.append(document.createElement('b'), label)
    $('riverMap').append(stop)
    $('track').append(document.createElement('i'))
  })

  function progress(part, done) {
    $('place').textContent = missions[part].place + ' · 航海日志'
    for (const [i, node] of [...$('track').children].entries()) {
      node.className = i < done ? 'lit' : i === part ? 'here' : ''
    }
  }

  function chart(part, done, review) {
    const current = missions[part]
    $('atlas').hidden = false
    $('reward').textContent = review
      ? '奇奇的航海日志　' + done + ' / 6'
      : done
        ? '已点亮　' + missions[done - 1].reward
        : '你是小猿奇奇　·　' + (underwater ? '潜艇瞭望员' : '今晚的瞭望员')
    $('goal').textContent = current.place + ' · ' + current.goal
    paintChart(done, underwater)
    document.querySelectorAll('.stop').forEach((stop, i) => {
      stop.className = 'stop ' + (i < done ? 'lit' : i === part ? 'here' : '')
      stop.disabled = i >= done || (!review && done < missions.length)
      if (stop.disabled) delete stop.dataset.evidence
      else stop.dataset.evidence = missions[i].evidence
      stop.firstChild.innerHTML = icon(i < done ? 'done' : landmarks[i])
    })
    for (const [i, node] of [...$('friends').children].entries()) {
      node.className = done >= unlockAt[i] ? 'lit' : ''
      if (!review && done === unlockAt[i]) node.classList.add('new')
    }
    $('story').hidden = review
    $('story').querySelector('strong').textContent = current.story
    $('story').querySelector('p').textContent = current.zh
    $('notes').hidden = !review
    $('notes').replaceChildren()
    for (const [i, entry] of missions.slice(0, done).entries()) {
      const row = document.createElement('button')
      row.dataset.evidence = entry.evidence
      row.innerHTML = icon(landmarks[i]) + '<span></span>' + icon('sound')
      row.querySelector('span').textContent = entry.place + '　' + entry.clue
      row.title = '重听' + entry.place + '的线索'
      $('notes').append(row)
    }
    if (!done) $('notes').textContent = current.zh
    $('retell').hidden = review
    $('continue').textContent = review ? '返回现场' : part ? '继续航行' : underwater ? '潜入深海' : '登船出发'
  }
  return { progress, chart }
}
