import * as T from 'three'
import { animal, batch, box, brass, group, navy, oval, ring, pole } from './art.js'
import { createLens } from './cinema.js'
import { Lookout, gripWheel } from './lookout.js'
import { wheel } from './world.js'
import { helmStation } from './follow.js'
import { castScale } from './cast.js'
import { articulation } from './sound.js'
import { createCourse } from './sea-course.js'
import { createOcean, reef, portholes } from './sea-reef.js'
import { school, swimmingFish, submersible } from './sea-fish.js'

const ports = [0.21, 0.5, 0.79]
const fish = ['spot', 'stripe', 'luna']
const portraits = ['stripe', 'luna', 'spot']
const { sin, cos, PI } = Math
const { smoothstep, damp } = T.MathUtils

function diver(scene) {
  const pip = animal(scene, 'pip', 0, 0, 0)
  // Remove the dock shadow while he floats outside the sub.
  pip.root.children.find((child) => child.isMesh).visible = false
  const suit = group(pip.root)
  ring(suit, brass, 0, 1.27, 0, 0.81, 0.081).rotation.x = PI / 2
  for (const side of [-1, 1]) {
    pole(suit, brass, side * 0.41, 1, -0.55, 0.26, 1.27)
    oval(suit, navy, side * 0.41, 1.65, -0.55, 0.26, 0.17, 0.26)
    oval(suit, '#e18e1d', side * 0.37, 0.018, 0.43, 0.28, 0.08, 0.46)
  }
  batch(suit)
  const glass = new T.Mesh(
    new T.SphereGeometry(1.18, 40, 30),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
    varying vec3 n,v;
    void main(){
      n=normalMatrix*normal;
      vec4 view=modelViewMatrix*vec4(position,1.);
      v=-view.xyz;
      gl_Position=projectionMatrix*view;
    }`,
      fragmentShader: `
    varying vec3 n,v;
    void main(){
      float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.);
      float shine=smoothstep(.976,.995,dot(normalize(n),normalize(vec3(-.45,.58,.68))));
      gl_FragColor=vec4(.64,.95,1.,.045+.83*rim+.44*shine);
    }`,
    }),
  )
  glass.scale.set(1.14, 1.26, 1.14)
  glass.position.y = 0.42
  pip.head.add(glass)
  return pip
}

function pilot(camera) {
  const hands = new Lookout(camera)
  const bridge = group(camera, 0, 0, -0.61)
  const dash = group(bridge)
  for (const side of [-1, 1]) {
    box(dash, '#cb7522', side * 1.09, -1.13, 0, 2.4, 0.64, 0.32, 0.14).rotation.z = side * 0.12
    box(dash, navy, side * 1.09, -1.14, 0.146, 2.35, 0.53, 0.13, 0.063).rotation.z = side * 0.12
    for (let i = 0; i < 4; i++) {
      const x = side * (0.55 + i * 0.34),
        y = -1 + i * 0.05
      ring(dash, brass, x, y, 0.21, 0.132, 0.024)
      oval(dash, '#075268', x, y, 0.216, 0.124, 0.124, 0.023)
      box(dash, '!#ffec9a', x, y + 0.037, 0.242, 0.014, 0.094, 0.012).rotation.z = sin(i * 4)
    }
  }
  batch(dash)
  const helm = wheel(bridge, 0, -1.09, 0.2, 0.54)
  gripWheel(helm)
  let reached
  return (s, hidden, dt) => {
    const drive = s.art === 'drive'
    bridge.visible = !hidden
    hands.rig.visible = !hidden && !drive
    if (hidden) return
    bridge.scale.setScalar(0.61 * Math.tan((camera.fov * PI) / 360))
    helm.visible = drive
    helm.rotation.z = damp(helm.rotation.z, -0.49 * s.steering, 6, dt)
    if (!drive) {
      if (s.reach && reached !== s.reach) {
        reached = s.reach
        hands.reach(s.reach.x * 2 - 1, 1 - s.reach.y * 2, s.clock)
      }
      hands.update(s, s.clock)
    }
  }
}

export async function createSea(canvas) {
  const coarse = matchMedia('(pointer:coarse)').matches
  const renderer = new T.WebGLRenderer({ canvas, alpha: false, powerPreference: 'high-performance' })
  const lens = createLens(renderer)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(55, 1, 0.05, 95)
  scene.add(camera)
  const { ocean, ambient, sun } = createOcean(scene)
  const lamp = new T.SpotLight(0xffefbd, 0, 22, 0.201, 0.87, 1.64)
  scene.add(lamp, lamp.target)
  const { coast, plant } = reef(scene)
  const windows = portholes(scene, plant)
  const course = createCourse(scene, plant)
  const shoal = school(scene, coarse)
  const pip = diver(scene)
  const player = animal(scene, 'player', 0, 0, 0)
  const finn = animal(new T.Group(), 'finn', 0, 0, 0)
  const cast = Object.fromEntries(fish.map((id) => [id, swimmingFish(scene, id)]))
  const sub = submersible(scene)
  const cockpit = pilot(camera)
  const { station, steer } = helmStation(camera, 'sub')
  const gaze = new T.Vector2()
  const target = new T.Vector3()
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, (coarse ? 1280 : 1680) / innerWidth, 1.5))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const pointer = new T.Vector2()
  const raycaster = new T.Raycaster()
  function cluePoint(art, i) {
    if (art === 'windows') {
      target.copy(windows.root.position)
      target.x += (i - 1) * windows.spacing
    } else {
      const list = art === 'fish' ? fish : portraits
      target.copy(cast[list[i]].root.position)
    }
    target.project(camera)
    return { x: (target.x + 1) / 2, y: (1 - target.y) / 2 }
  }
  function pick(art, x, y) {
    pointer.set(x * 2 - 1, 1 - y * 2)
    raycaster.setFromCamera(pointer, camera)
    if (art === 'windows') return windows.pick(raycaster.ray)
    if (art === 'photo') return raycaster.intersectObject(sub.root).length ? { index: 0 } : null
    if (art !== 'fish' && art !== 'zoom') return null
    const list = art === 'fish' ? fish : portraits
    for (const [index, id] of list.entries()) {
      const body = cast[id].root
      if (!body.visible) continue
      if (raycaster.intersectObject(body).length) return { index }
      // Keep a small touch allowance around the swimming fish.
      target.copy(body.position).project(camera)
      if (Math.abs(pointer.x - target.x) < 0.21 && Math.abs(pointer.y - target.y) < 0.24) return { index }
    }
    return null
  }
  function draw(s, dt) {
    const { art, clock: t, elapsed, ride } = s
    const ratio = camera.aspect
    const cover = art === 'poster'
    const driving = art === 'drive'
    const photo = ['photo', 'victory', 'zoom'].includes(art)
    const cabin = ['windows', 'open', 'hull', 'afraid'].includes(art)
    const lampOn = ['windows', 'wall', 'fish'].includes(art)
    const progress = smoothstep(elapsed, 0, 3.65)
    const zoom = art === 'zoom' ? smoothstep(elapsed, 0, 0.85) : 0
    camera.fov = driving ? 63 : 55
    camera.updateProjectionMatrix()
    const slope = Math.tan((camera.fov * PI) / 360)
    const span = 2 * ratio * slope
    const look = driving || photo || cover ? 0 : lampOn ? 0.22 : 1
    gaze.x = damp(gaze.x, (s.x - 0.5) * look, 4, dt)
    gaze.y = damp(gaze.y, (s.y - 0.42) * look, 4, dt)
    camera.position.set(0.16 * sin(0.68 * t) + gaze.x, 0.063 * cos(t) - gaze.y * 0.42, 0)
    camera.rotation.set(-0.12 * gaze.y, -0.26 * gaze.x, 0.008 * sin(0.83 * t))
    if (cabin) {
      const approach = s.id === 'enter' ? 3.4 - 1.4 * progress : 0
      const distance = 3.65 / (span * 0.29) + approach
      camera.position.set(
        0.083 * sin(t) + gaze.x * 0.3,
        0.48 - 0.16 * slope * distance + 0.033 * sin(t),
        distance - 7,
      )
      camera.rotation.y = -0.045 * gaze.x
    } else if (driving) {
      camera.position.set(ride.x, 0.055 * sin(ride.distance * 0.4), -ride.distance)
      camera.rotation.set(s.follow ? -0.093 : 0, -s.steering * 0.035, -0.031 * s.steering)
    } else if (photo) {
      camera.position.set(zoom * ratio * 3.1, zoom * 0.66, -zoom * 5.9)
      camera.rotation.set(0, 0, 0)
    } else if (art === 'mouth') {
      camera.rotation.x = 0.167 * sin(progress * PI)
      camera.rotation.z = 0.13 * progress
    } else if (art === 'reef') {
      camera.position.z = 2 * (1 - progress)
    }
    if (!driving && !photo) {
      camera.rotation.y += s.pan
      camera.rotation.x += s.tilt
    }
    ocean(t, camera)
    coast.visible = !driving && !cabin && !photo
    windows.root.visible = cabin
    if (cabin) windows.update(s, dt)
    course.root.visible = driving
    if (driving) course.update(ride)
    ambient.intensity = lampOn ? 1.08 : 1.84
    sun.intensity = lampOn ? 1.15 : 2.13
    lamp.intensity = lampOn ? (cabin ? 95 : 41) : 0
    if (lampOn) {
      camera.updateMatrixWorld()
      lamp.position.copy(camera.position)
      target.set(s.x * 2 - 1, 1 - s.y * 2, 0.9).unproject(camera)
      lamp.target.position.copy(target)
    }
    cockpit(s, cover || photo || s.follow, dt)
    let mode = 'ribbon'
    if (cabin) mode = art === 'afraid' ? 'ribbon' : null
    if (driving) mode = 'trail'
    if (photo) mode = zoom > 0.66 ? null : 'giant'
    if (art === 'mouth' || art === 'wall') mode = art
    shoal(s, mode, ratio)
    for (const actor of Object.values(cast)) actor.root.visible = false
    // Block the actors at distinct depths. Camera bob and the player's
    // head movement then produce parallax against the set.
    function show(id, x, y, width, depth, yaw = 0.46, tilt = 0) {
      const actor = cast[id]
      const scale = (Math.min(width * span, 1.21) * depth) / 2.56
      actor.root.visible = true
      actor.root.scale.setScalar(scale)
      actor.root.position.set(
        (x - 0.5) * span * depth,
        (0.5 - y) * 2 * slope * depth + 0.046 * sin(2 * t + x * 6),
        -depth,
      )
      if (cabin) actor.root.position.z += camera.position.z
      actor.animate(t + fish.indexOf(id), articulation(id), yaw, tilt)
      return actor.root
    }
    pip.root.visible = false
    function buddy(x, y, height, depth, turn, wave = false) {
      const size = (height * 2 * slope * depth) / 3.86
      pip.root.visible = true
      pip.root.scale.setScalar(size)
      pip.root.position.set(
        (x - 0.5) * span * depth,
        (0.5 - y) * 2 * slope * depth - 1.86 * size + 0.078 * cos(2 * t),
        -depth,
      )
      if (cabin && art !== 'open') pip.root.position.z += camera.position.z
      pip.root.rotation.set(0.08 * sin(t), turn, 0.082 * sin(t * 1.5))
      pip.animate(t, articulation('pip'), s.id === 'school', wave, s.id === 'warn' || art === 'mouth')
    }
    player.root.visible = cover
    station.visible = !!s.follow
    if (s.follow) {
      // Keep the lens inside the moving sub, clear of the wreck's walls.
      const turn = driving ? s.steering : -s.pan
      station.scale.setScalar(slope * (driving ? 0.235 : 0.25))
      station.position.set((driving ? -0.145 : -0.327) * span, -0.778 * slope, -1)
      station.rotation.set(0.18, -0.26 + turn * 0.13, 0.025 * turn)
      steer(player, t, turn)
      player.head.rotation.x += s.tilt
    }
    if (cover) {
      // Leave space for Pip's glasses as he bobs behind Kiki on tablets.
      const narrow = 1 - smoothstep(ratio, 1.25, 1.58)
      const scale = Math.min(castScale.player, ratio / 1.69)
      const offset = 0.05 + 0.027 * narrow
      player.root.position.set(offset * span * 3.6, -1.5, -3.6)
      player.root.scale.setScalar(scale)
      player.root.rotation.y = -0.18
      player.animate(t, 0, false, true)
      const pipHeight = scale * castScale.pip / castScale.player
      buddy(0.825 + 0.012 * narrow, 0.475 - 0.067 * narrow, pipHeight, 4.55, -0.49, true)
      show('luna', 0.842, 0.79, 0.229, 2.8, 0.56, -0.1)
    } else if (art === 'reef' || art === 'school') {
      buddy(0.75, 0.422, 0.636, 4.35, -0.49, art === 'reef' || s.id === 'joke')
      if (art === 'school') show('luna', 0.395, 0.455, 0.31, 3.1, PI - 0.63, 0.09)
    }
    if (art === 'mouth' && progress < 0.8)
      buddy(0.76 + 0.42 * progress, 0.43 - 0.38 * progress, 0.49, 3.76, -0.56, true)
    if (art === 'close') show('luna', 0.51, 0.407, 0.485, 3.12, 0.65 + 0.3 * sin(t * 1.5))
    if (art === 'fish' || art === 'zoom') {
      const list = art === 'fish' ? fish : portraits
      list.forEach((id, i) => {
        const lit = Math.abs(s.x - ports[i]) < 0.135
        const obj = show(id, ports[i], 0.42, 0.249, 4, (lit ? 0.25 : 0.59) - 0.36 * (i - 1))
        if (art === 'zoom') {
          obj.position.x += ratio * 3.1
          obj.position.y += 0.66
          obj.position.z -= 5.9
          obj.visible = zoom > 0.63
        }
      })
    }
    if (s.id === 'warn') buddy(0.875, 0.545, 0.381, 3.48, -0.72, true)
    if (['gap', 'knock', 'order'].includes(s.id)) {
      const escape = s.id === 'gap' ? smoothstep(elapsed, 0, 2) : 1
      const luna = show('luna', 0.5, 0.42, 0.122, 4.15, -0.5 - 1.33 * escape)
      luna.position.z -= (4.1 + camera.position.z) * escape
    }
    if (art === 'open') buddy(0.5, 0.42, 0.29, 8.4, -0.1, true)
    if (art === 'afraid')
      show('luna', 0.54 - 0.23 * progress, 0.42 + 0.08 * progress, 0.325, 3.45, PI - 0.62, -0.17)
    if (s.id === 'board') show('luna', 0.37, 0.42, 0.25, 3.7, PI - 0.45)
    if (driving) {
      const luna = show('luna', ride.guide, s.follow ? 0.467 : 0.53, 0.115, 3, ride.blocked ? PI - 0.62 : -1.96)
      luna.position.x += ride.x
      luna.position.z -= ride.distance
    }
    if (art === 'freedom')
      show(
        'luna',
        0.25 + progress * 0.51,
        0.53 - 0.21 * progress,
        0.26 - 0.15 * progress,
        3 + progress * 4,
        PI - 0.38 + progress,
        0.2,
      )
    sub.root.visible = photo && zoom < 0.66
    if (sub.root.visible) {
      sub.root.scale.setScalar(0.41 * ratio)
      sub.root.position.set(0.305 * span * 8.56, 0.89, -8.56)
      sub.propeller.rotation.x = t * 9
    }
    lens(scene, camera, driving ? 'wreck' : cabin || photo ? 'shoal' : 'reef')
  }
  return { draw, pick, cluePoint, renderer, actors: { player, finn, pip, luna: cast.luna } }
}
