import * as T from 'three'
import { missions, cast } from './lesson.js'
import { icon } from './icons.js'

const $ = (id) => document.getElementById(id)
const landmarks = ['moon', 'bridge', 'reeds', 'pine', 'boat', 'lamp']
const routeY = (x) => 105 + 39 * Math.cos(((x - 80) * Math.PI) / 148)

// Render small portraits from the same meshes as the speaking cast.
function portraits(world) {
  const { renderer, captain, rabbits, ducks, fox } = world
  const actors = { player: world.player, finn: captain, dot: rabbits[0], pip: rabbits[1], duck: ducks[2], ember: fox }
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
    model.position.set(0, 0, 0)
    model.rotation.set(0, 0.1, 0)
    model.scale.setScalar(1)
    studio.add(model)
    const bunny = id === 'dot' || id === 'pip'
    cam.position.set(0, bunny ? 2.31 : 2.16, bunny ? 4.42 : 3.98)
    renderer.render(studio, cam)
    const badge = document.createElement('div')
    const img = new Image()
    img.src = renderer.domElement.toDataURL()
    img.alt = cast[id].split(' · ')[0]
    badge.append(img, id === 'player' ? '奇奇·你' : cast[id].split(' · ')[1])
    $('friends').append(badge)
    studio.remove(model)
  }
  renderer.setSize(original.x, original.y, false)
}

function paintChart(done) {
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

export function createAtlas(world) {
  portraits(world)
  $('compass').innerHTML = icon('badge')
  $('retell').innerHTML = icon('sound')
  missions.forEach((mission, i) => {
    const stop = document.createElement('div')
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
}

export function progress(part, done) {
  $('place').textContent = missions[part].place + ' · 航海日志'
  for (const [i, node] of [...$('track').children].entries()) {
    node.className = i < done ? 'lit' : i === part ? 'here' : ''
  }
}

export function chart(part, done, review) {
  const current = missions[part]
  $('atlas').hidden = false
  $('reward').textContent = review
    ? '奇奇的航海日志　' + done + ' / 6'
    : done
      ? '已点亮　' + missions[done - 1].reward
      : '你是小猴奇奇　·　今晚的瞭望员'
  $('goal').textContent = done === 6 ? '六站全亮，灯会开始了！' : current.place + ' · ' + current.goal
  paintChart(done)
  document.querySelectorAll('.stop').forEach((stop, i) => {
    stop.className = 'stop ' + (i < done ? 'lit' : i === part ? 'here' : '')
    stop.firstChild.innerHTML = icon(i < done ? 'done' : landmarks[i])
  })
  const unlockAt = [0, 1, 2, 2, 3, 4]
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
  $('continue').textContent = review ? '返回现场' : part ? '继续航行' : '登船出发'
}
