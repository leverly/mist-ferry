import * as T from 'three'
import { shots } from './lesson.js'
import { audio, articulation } from './sound.js'
import { MoonRide } from './ride.js'
import { createPreview } from './preview.js'
import { Lookout, gripWheel } from './lookout.js'
import { chase, gesture, helmStation, placePlayer } from './follow.js'
import { lantern } from './art.js'
import { castScale } from './cast.js'

const clamp = T.MathUtils.clamp,
  lerp = T.MathUtils.lerp
function ease(v) {
  v = clamp(v, 0, 1)
  return v * v * (3 - 2 * v)
}
const ashore = new Set(['dock', 'trail', 'trunk', 'around', 'fox', 'rescue', 'return'])
export const lanes = [-3.1, 3.1, -2.95, 2.63, 0]
export class Voyage {
  constructor(world) {
    this.w = world
    this.lookout = new Lookout(world.camera)
    gripWheel(world.tiller)
    this.pilot = helmStation(world.hull, 'ferry')
    this.pilot.station.position.set(0.43, 0, -0.81)
    this.pilot.station.scale.setScalar(castScale.player)
    this.handLight = lantern(world.player.arms[0], -0.13, -0.76, 0.38, 0.76)
    this.handLight.visible = false
    this.from = new T.Vector3()
    this.focus = new T.Vector3()
    this.aim = new T.Vector3()
    this.eye = new T.Vector3()
    this.reset()
  }
  reset() {
    this.follow = false
    this.time = 0
    this.lookout.started = -1
    this.raft = 0
    this.lid = 0
    this.boarding = [0, 0]
    this.steering = 0
    this.forward = false
    this.leg = 0
    this.flash = 0
    this.w.hull.position.set(0, 0.48, 0)
    this.w.tickets.forEach((ticket) => (ticket.visible = true))
    this.w.camera.position.set(...shots.welcome.slice(0, 3))
    this.focus.set(0, 2.35, 0)
    this.enter({ shot: 'welcome', id: 'title', part: -1 })
  }
  enter(step) {
    this.step = step
    this.elapsed = 0
    this.pan = 0
    this.tilt = 0
    this.progress = 0
    this.from.copy(this.w.camera.position)
    this.startLook = this.focus.clone()
    this.startFov = this.w.camera.fov
    this.w.winch.visible = !!step.crank
    this.w.wetTicket.visible = step.id === 'ticket'
    this.w.rabbits[1].arms[0].rotation.x = step.id === 'ticket' ? -2.36 : -0.53
    this.w.tiller.visible = !!step.drive
    this.w.scope.visible = step.part < 1
    this.w.scarf.visible = step.part === 2 && step.id !== 'shore'
    this.w.gift.visible = ['sparks', 'invite', 'radio', 'location', 'signal'].includes(step.id)
    this.w.fiesta.visible = step.shot === 'festival'
    if (step.id === 'glide') {
      this.ride ??= new MoonRide()
      this.ride.reset()
    }
    if (step.id === 'home') this.w.hull.position.set(0, 0.48, 0)
    this.cut = ['pass', 'return', 'last', 'unlock', 'festival', 'tide'].includes(step.id)
    this.duration = step.id === 'title' ? 0 : step.id === 'land' ? 3 : this.cut ? 2.25 : 1.35
    if (step.id === 'home' || step.id === 'ripples') this.duration = 0
    this.travelStart = this.w.hull.position.clone()
  }
  canFollow() {
    return ['captain', 'welcome', 'sail', 'dock', 'trail', 'arrival'].includes(this.step.shot)
  }
  followPlayer() {
    const { w, step, time, elapsed } = this
    const { camera, player, hull } = w
    const { station, steer } = this.pilot
    camera.fov = camera.aspect < 1 ? 74 : 56
    camera.updateProjectionMatrix()
    if (step.shot === 'sail') {
      station.visible = true
      const turn = -w.tiller.rotation.z / 0.72
      steer(player, time, turn)
      chase(camera, station, turn, 2.4)
      return
    }
    const island = ashore.has(step.shot)
    const walking = step.shot === 'trail'
    const progress = walking ? ease(elapsed / 2.2) : 0
    const x = island ? -0.42 : step.shot === 'arrival' ? -1.95 : -1.33
    const z = island ? -71.38 - 3.87 * progress : 3.91
    const y = island ? 0.695 : 0
    const yaw = island ? 2.88 : step.id === 'desk' ? 3.15 : 2.43
    placePlayer(player, island ? w.scene : hull, castScale.player, yaw + this.pan * 0.42, time)
    player.root.position.set(x, y, z)
    player.head.rotation.y += this.pan * 0.6
    player.head.rotation.x += this.tilt
    const reach = Math.sin(Math.PI * clamp((time - this.lookout.started) / 0.6, 0, 1))
    gesture(player, time, reach, step.id === 'hello' && elapsed < 2.6, Math.sin(progress * Math.PI))
    if (walking) {
      player.arms[0].rotation.set(-1.19, 0, -0.46)
      this.handLight.quaternion.copy(player.arms[0].quaternion).invert()
      this.handLight.visible = true
    }
    // Orbit around Kiki, keeping room for the dialogue on the right.
    const side = Math.min(2.54, camera.aspect * 1.49)
    camera.position.set(side, 2.49, 4.45).applyAxisAngle(new T.Vector3(0, 1, 0), this.pan)
    camera.position.add(player.root.position)
    if (!island) camera.position.add(hull.position)
    camera.rotation.set(-0.23 + this.tilt * 0.26, this.pan, 0, 'YXZ')
    camera.updateMatrixWorld()
  }
  steer(dt) {
    const { hull, tiller } = this.w
    const targetX = lanes[this.leg]
    const x = clamp(hull.position.x + this.steering * dt * 3.4, -4.3, 4.3)
    const z = Math.max(-61, -30 - (this.leg + 1) * 6.2)
    hull.position.x = x
    hull.position.z = Math.max(z, hull.position.z - dt * 1.06)
    tiller.rotation.z = lerp(tiller.rotation.z, -this.steering * 0.72, 1 - Math.exp(-dt * 5))
    if (hull.position.z === z && Math.abs(x - targetX) < 1.13) {
      this.leg++
      return this.leg === lanes.length ? 'arrived' : 'gate'
    }
  }
  updateBoat(dt) {
    const { step, elapsed, w } = this
    const { hull, ducks, raft, rabbits, fox } = w
    let event
    w.player.root.visible = step.id === 'title'
    if (w.player.root.visible) {
      // Fit Kiki between the button and Finn's face on narrower covers.
      const narrow = clamp((1.6 - w.camera.aspect) / 0.6, 0, 1)
      const portrait = w.camera.aspect < 1
      placePlayer(w.player, hull, castScale.player, -0.185, this.time)
      w.player.root.position.set(portrait ? 0.55 : lerp(-0.56, -0.37, narrow), 0, 2.24)
      gesture(w.player, this.time, 0, true)
    }
    hull.position.y = 0.48 + Math.sin(this.time * 1.58) * 0.037
    if (step.id === 'pass') hull.position.z = lerp(-14, -30, ease((elapsed - 1) / 7))
    if (step.drive) event = this.steer(dt)
    if (step.shot === 'festival' && (step.id !== 'festival' || elapsed >= this.duration / 2)) {
      const clock = step.id === 'festival' ? elapsed : step.id === 'promise' ? 6 + elapsed : 14
      hull.position.z = lerp(-92, -100, ease((clock - 1) / 11))
      w.fiesta.position.y = clock * 0.13
    }
    if (['red', 'land'].includes(step.id)) {
      const end = step.id === 'red' ? -61 : -67
      const duration = step.id === 'red' ? 1.25 : 3
      hull.position.z = lerp(this.travelStart.z, end, ease(elapsed / duration))
      hull.position.x = lerp(this.travelStart.x, 0, ease(elapsed / duration))
    }
    if (step.crank || step.hop) {
      const target = step.hop ? 1 : this.progress / 3
      this.raft = Math.min(target, this.raft + dt * 0.19)
      hull.position.z = -14 * this.raft
      w.winch.rotation.z = -this.raft * Math.PI * 5
    }
    const onDeck = step.part > 1 || step.id === 'thanks' || step.id === 'clue'
    if (onDeck) this.raft = 1
    raft.position.set(
      lerp(-2, -2.2, this.raft),
      0.07 + Math.sin(this.time * 2) * 0.054,
      lerp(-20, -17.54, this.raft),
    )
    raft.visible = !onDeck
    if (step.id === 'sleepy' || step.id === 'two' || step.id === 'where' || this.raft > 0)
      this.lid = Math.min(1, this.lid + dt * 0.93)
    w.caseLid.rotation.x = -this.lid * 1.92
    rabbits.forEach((rabbit, i) => {
      const onBoard = onDeck || (step.hop && i < this.progress)
      if (onBoard) this.boarding[i] = Math.min(1, this.boarding[i] + dt * 0.78)
      const u = this.boarding[i]
      rabbit.root.visible = !i || this.lid > 0.24
      rabbit.root.position.set(
        lerp(i ? 0.68 : -0.61, -1.92 + i * 1.13 + hull.position.x - raft.position.x, u),
        lerp(0.31, hull.position.y - raft.position.y, u) + Math.sin(u * Math.PI) * 1.62,
        lerp(0, hull.position.z - 0.97 - raft.position.z, u),
      )
      rabbit.root.position.add(raft.position)
      const actor = i ? 'pip' : 'dot'
      rabbit.root.scale.setScalar(castScale[actor] * (i ? Math.max(0.01, this.lid) : 1))
      rabbit.animate(this.time + i, articulation(actor), false, step.hop || audio.actor === actor || (i && step.id === 'two'))
    })
    ducks.forEach((duck, i) => {
      const swimming = step.drive
      duck.root.visible = step.part === 2
      const x = swimming ? (lanes[this.leg] ?? 0) : 0
      const z = swimming ? hull.position.z - 9 : step.id === 'pass' || step.shot === 'ducks' ? -36.5 : -68
      duck.root.position.x = lerp(duck.root.position.x, x + 1.02 * (i - 1), 1 - Math.exp(-dt * 1.54))
      duck.root.position.z = z + Math.abs(i - 1) * 0.43
      duck.root.position.y = -0.19 + 0.077 * Math.sin(this.time * 3 + i)
      duck.root.rotation.y = swimming ? Math.PI + 0.11 * Math.sin(this.time * 3 + i) : 0.03
      duck.animate(this.time, i === 2 ? articulation('duck') : 0, false, false)
    })
    const returned = (step.id === 'last' && elapsed >= this.duration / 2) || step.part === 5
    if (returned) fox.root.position.set(-1.26, hull.position.y, 2.15 + hull.position.z)
    else fox.root.position.set(-0.26, 0.73, -83.7)
    fox.root.rotation.y = returned ? 0.21 : 1.74
    fox.neckwear.visible = step.part > 3 || ['share', 'sparks', 'invite'].includes(step.id)
    fox.animate(
      this.time,
      articulation('ember'),
      audio.listening,
      returned,
      step.part === 3 && step.id !== 'invite',
    )
    w.scarf.position.y = step.id === 'color' ? 0.52 : 0.17 + 0.08 * Math.sin(this.time * 3)
    w.scarf.rotation.x = step.id === 'color' ? 0.22 : 0
    if (step.id === 'signal') {
      w.gift.position.set(1.64, 1.52, -82.9)
    } else if (step.shot === 'fox') {
      w.gift.position.set(0.59, 1.88 + 0.045 * Math.sin(this.time * 3), -83.06)
    } else w.gift.position.set(0.64, 1.19, -83.48)
    this.flash = Math.max(0, this.flash - dt * 1.8)
    w.beacon.position.copy(w.gift.position)
    w.beacon.intensity = (w.gift.visible ? 3 : 0) + this.flash * 20
    if (step.id === 'sparks') {
      const color = ['#ffde72', '#457fff', '#ffdd77', '#ff3621'][this.progress]
      w.beacon.color.set(color)
      w.flare.material.color.set(color)
    } else {
      w.beacon.color.set('#ffde72')
      w.flare.material.color.set('#ffcf55')
    }
    w.flare.position.copy(w.gift.position)
    w.flare.material.opacity = this.flash
    w.ticket.visible = step.id === 'last' && returned
    w.scene.fog.density = lerp(
      w.scene.fog.density,
      step.shot === 'rescue' ? 0.094 : step.part === 5 ? 0.018 : 0.032,
      1 - Math.exp(-dt),
    )
    w.captain.animate(
      this.time,
      articulation('finn'),
      audio.listening,
      step.id === 'hello' || step.id === 'last' || (step.id === 'title' && this.time % 9 < 2.75),
    )
    w.helm.rotation.z = 0.24 + 0.082 * Math.sin(this.time * 1.8)
    return event
  }
  positionCamera() {
    const { w, step, time } = this
    const { camera, hull } = w
    const [x, y, z, a, b, c, fov] = shots[step.shot]
    this.eye.set(x, y, z)
    this.aim.set(a, b, c)
    const portrait = camera.aspect < 1
    const cover = step.id === 'title'
    if (cover && portrait) {
      this.eye.set(1.13, 2.71, 7.26)
      this.aim.set(1.13, 1.48, 1.53)
    } else if (cover) {
      const narrow = clamp((1.6 - camera.aspect) / 0.6, 0, 1)
      this.eye.set(0, 2.23, 6.77 + 1.31 * narrow)
      this.aim.set(-1.51 + 0.46 * narrow, 1.56, 0)
    }
    if (!ashore.has(step.shot)) {
      for (const point of [this.eye, this.aim]) {
        point.x += hull.position.x
        point.z += hull.position.z
        point.y += hull.position.y - 0.48
      }
    }
    let u = this.duration ? ease(this.elapsed / this.duration) : 1
    if (this.cut) u = u >= 0.5 ? 1 : 0
    const aspectFactor = Math.max(1, Math.min(1.72, 1.26 / camera.aspect))
    const angle = cover && portrait ? 53 : Math.min(82, fov * aspectFactor)
    camera.fov = lerp(this.startFov, angle, u)
    camera.updateProjectionMatrix()
    camera.position.lerpVectors(this.from, this.eye, u)
    camera.position.y += 0.012 * Math.sin(time * 1.5)
    this.focus.lerpVectors(this.startLook, this.aim, u)
    camera.lookAt(this.focus)
    camera.rotateY(this.pan)
    camera.rotateX(this.tilt)
    camera.updateMatrixWorld()
  }
  update(dt) {
    this.time += dt
    this.elapsed += dt
    if (this.step.id === 'glide')
      return this.ride.update(dt, this.steering, this.forward, this.elapsed, this.w, this.follow)
    if (this.step.teaser && !this.step.shot) {
      this.preview ??= createPreview()
      return this.preview(this)
    }
    const event = this.updateBoat(dt)
    this.pilot.station.visible = false
    this.handLight.visible = false
    const atBow = this.follow && this.step.shot === 'sail'
    this.w.captain.root.visible = this.w.helm.visible = !atBow
    this.w.tiller.visible = !!this.step.drive && !this.follow
    this.positionCamera()
    this.lookout.update(this.step, this.time)
    if (this.follow) {
      this.lookout.rig.visible = false
      this.followPlayer()
    }
    this.w.draw(this.time, this.step)
    return event
  }
}
