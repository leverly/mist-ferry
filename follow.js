import * as T from 'three'
import { batch, box, brass, group, navy, oval, pole, ring } from './art.js'
import { wheel, wood } from './world.js'

// Move the same actor between the deck, island and return course.
export function placePlayer(player, parent, size, yaw, time) {
  const { root, arms, boots } = player
  if (root.parent !== parent) parent.add(root)
  root.visible = true
  root.scale.setScalar(size)
  root.rotation.set(0, yaw, 0)
  player.animate(time, 0, false, false)
  for (let i = 0; i < 2; i++) {
    arms[i].rotation.set(-0.39, 0, i ? 0.21 : -0.21)
    boots[i].position.y = boots[i].position.z = 0
  }
}

export function gesture(player, time, reach, wave = false, stride = 0) {
  const { arms, boots } = player
  const swing = Math.sin(time * 12) * stride
  for (let i = 0; i < 2; i++) {
    const step = i ? swing : -swing
    boots[i].position.z = step * 0.22
    boots[i].position.y = Math.max(0, step) * 0.13
    arms[i].rotation.x += step * 0.45
  }
  // Local -X is Kiki's right hand when seen from behind.
  if (wave) arms[0].rotation.z = -2.36 + 0.29 * Math.sin(time * 7)
  else arms[0].rotation.x -= 1.46 * reach
}

// A physical helm with the wheel just beyond the pilot's shoulders.
// The water and submarine courses follow the pilot in world coordinates.
export function helmStation(parent, kind) {
  const station = group(parent)
  station.visible = false
  const deck = group(station)
  const sea = kind === 'sub'
  if (kind === 'launch') {
    for (let i = -5; i <= 5; i++) {
      box(deck, i % 2 ? '#bd7746' : '#db9156', i * 0.52, -0.136, 0, 0.51, 0.26, 4.1, 0.038)
    }
    for (const side of [-1, 1]) {
      box(deck, wood, side * 2.8, 0.19, 0, 0.25, 0.68, 4.1, 0.12)
      box(deck, brass, side * 2.8, 0.53, 0, 0.275, 0.073, 4.1, 0.035)
      pole(deck, wood, side * 2.7, 0.59, -1.86, 0.1, 1.17)
      oval(deck, brass, side * 2.7, 1.219, -1.86, 0.16)
    }
    box(deck, wood, 0, 0.21, -1.98, 5.66, 0.54, 0.22, 0.08)
  } else if (sea) {
    box(deck, navy, 0, -0.17, 0, 5.4, 0.34, 4, 0.16)
    for (const side of [-1, 1]) {
      box(deck, '#ffae26', side * 2.56, 0.29, 0, 0.38, 1.04, 4, 0.18)
      box(deck, '#ffa61f', side * 1.31, 0.54, -1.54, 2.76, 1.2, 0.65, 0.19)
      box(deck, navy, side * 1.31, 0.6, -1.23, 2.63, 0.83, 0.23, 0.11)
      for (let i = 0; i < 3; i++) {
        const x = side * (0.98 + i * 0.58)
        ring(deck, brass, x, 0.68, -1.09, 0.225, 0.035)
        oval(deck, '#17717a', x, 0.68, -1.1, 0.218, 0.218, 0.05)
        box(deck, '!#ffe5a1', x, 0.71, -1.041, 0.038, 0.25, 0.036).rotation.z = i - 1
      }
    }
  }
  box(deck, sea ? navy : wood, 0, 0.48, -0.96, 0.27, 0.96, 0.26, 0.059)
  batch(deck)
  const helm = wheel(station, 0, 1.01, -0.782, 0.66)
  function steer(player, time, turn) {
    placePlayer(player, station, 1, Math.PI, time)
    player.root.position.set(0, 0, 0)
    player.head.rotation.y -= turn * 0.44
    player.head.rotation.z += turn * 0.12
    helm.rotation.z = -turn * 0.54
    player.arms[0].rotation.x = -1.56 + turn * 0.48
    player.arms[1].rotation.x = -1.56 - turn * 0.48
  }
  return { station, steer }
}

export function chase(camera, station, turn, rise = 0) {
  const distance = 3.22 / Math.tan(T.MathUtils.degToRad(camera.fov / 2))
  camera.position.set(1.23 - turn * 0.28, 3.42 + rise, distance + 0.33 * rise)
  station.localToWorld(camera.position)
  station.getWorldQuaternion(camera.quaternion)
  camera.rotateY(0.08)
  camera.rotateX(-0.17 - 0.102 * rise)
  camera.rotateZ(-turn * 0.055)
  camera.updateMatrixWorld()
}
