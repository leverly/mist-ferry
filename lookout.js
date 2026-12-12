import * as T from 'three'
import { batch, box, brass, group, lantern, monkeyCoat, monkeyFur, navy, oval, pole, ring } from './art.js'

// The wrist is the pivot. A mirrored right hand puts both thumbs on the inside.
function hand(parent, side) {
  const wrist = group(parent)
  wrist.scale.x = side
  const arm = group(wrist)
  pole(arm, monkeyCoat, 0, -1.35, 0, 0.236, 2.48, 0.112)
  pole(arm, navy, 0, -0.177, 0, 0.13, 0.115)
  for (const y of [-0.225, -0.12]) pole(arm, brass, 0, y, 0, 0.133, 0.023)
  oval(arm, monkeyFur, 0, -0.047, 0, 0.104, 0.178, 0.09)
  oval(arm, monkeyFur, 0, 0.062, 0, 0.135, 0.119, 0.097)
  oval(arm, '#ffc18a', -0.109, 0.082, -0.023, 0.055, 0.096, 0.057).rotation.z = 0.47
  ring(arm, brass, 0, -0.174, 0.13, 0.061, 0.012)
  oval(arm, '#165965', 0, -0.174, 0.129, 0.057, 0.057, 0.011)
  box(arm, '#ffe780', 0, -0.174, 0.145, 0.035, 0.065, 0.01).rotation.z = -0.46
  batch(arm)
  const fingers = group(wrist, 0, 0.129, 0)
  for (let i = -1; i <= 1; i++) {
    oval(fingers, '#e6995f', i * 0.076, 0.038, 0, 0.046, i ? 0.103 : 0.126, 0.054).rotation.z = -i * 0.135
  }
  batch(fingers)
  return { wrist, fingers }
}

export function gripWheel(wheel) {
  for (const side of [-1, 1]) {
    const { wrist, fingers } = hand(wheel, side)
    wrist.position.set(side * 0.76, 0.58, 0.16)
    wrist.scale.multiplyScalar(1.9)
    wrist.rotation.z = side * 0.75
    fingers.rotation.x = -1.55
  }
}

export class Lookout {
  constructor(camera) {
    this.rig = group(camera)
    this.left = hand(this.rig, -1)
    this.right = hand(this.rig, 1)
    this.light = lantern(this.left.wrist, -0.184, -0.203, -0.17, 0.83)
    this.radio = group(this.left.wrist, 0, 0.19, -0.137)
    box(this.radio, navy, 0, 0, 0, 0.258, 0.448, 0.165, 0.05)
    pole(this.radio, navy, 0.075, 0.325, 0, 0.018, 0.255)
    box(this.radio, '!#8effea', 0, 0.111, 0.087, 0.169, 0.057, 0.014)
    for (let j = 0; j < 3; j++) box(this.radio, brass, 0, 0.048 - j * 0.035, 0.086, 0.144, 0.014, 0.012)
    batch(this.radio)
    this.point = new T.Vector2()
  }
  reach(x, y, time) {
    this.point.set(x, y)
    this.started = time
  }
  update(step, time) {
    const { rig, left, right } = this
    const camera = rig.parent
    const scope = ['bridge', 'close'].includes(step.shot)
    rig.visible = !step.drive && !step.teaser && !['mirror', 'festival'].includes(step.shot) && step.id !== 'title'
    if (!rig.visible) return
    // Use half the viewport height as the unit, including during the telescope zoom.
    rig.position.z = -0.44
    const unit = -rig.position.z * Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    rig.scale.setScalar(unit * Math.min(1, camera.aspect))
    const width = Math.max(1, camera.aspect)
    const height = Math.max(1, 1 / camera.aspect)
    const bob = 0.019 * Math.sin(3 * time)
    this.light.visible = step.part === 3 && !['land', 'sparks', 'invite'].includes(step.id)
    this.radio.visible = ['radio', 'location'].includes(step.id)
    const holding = this.light.visible || this.radio.visible
    const lift = Math.sin(Math.PI * T.MathUtils.clamp((time - this.started) / 0.6, 0, 1))
    const wave = step.id === 'hello'
    left.wrist.position.set(-width * 0.73, height * (holding ? -0.18 : -0.85) + bob, 0)
    left.wrist.rotation.z = holding ? -0.16 : -0.55
    left.fingers.rotation.x = holding ? -1.26 : -0.67
    right.wrist.position.set(width * 0.73, height * (wave ? -0.35 : -0.85) + bob, 0)
    const reaching = step.id === 'share' ? left.wrist : right.wrist
    reaching.position.x = T.MathUtils.lerp(reaching.position.x, width * this.point.x, lift)
    reaching.position.y = T.MathUtils.lerp(reaching.position.y, height * this.point.y - 0.13, lift)
    reaching.position.z = -lift * 0.08
    right.wrist.rotation.z = wave ? 0.26 + 0.28 * Math.sin(time * 7) : 0.53 - 0.3 * lift
    right.fingers.rotation.x = wave ? 0 : -0.67 - lift * 0.75
    if (scope) {
      for (const [side, palm] of [[-1, left], [1, right]]) {
        palm.wrist.position.set(side * 0.698, -0.39 + bob, 0)
        palm.wrist.rotation.z = side * 0.57
        palm.fingers.rotation.x = -1.42
      }
    }
  }
  started = -1
}
