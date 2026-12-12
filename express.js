import * as T from 'three'
import { batch, box, brass, glow, group, oval, pole, random, ring, reflection } from './art.js'
import { nightSky } from './ride.js'

const ink = '#182348'
const lit = '!#ffed94'

function carriage(scene, paint, engine = false) {
  const car = group(scene)
  const body = group(car)
  box(body, ink, 0, -0.53, 0, 3.98, 0.25, 1.68, 0.1)
  box(body, brass, 0, -0.39, 0, 3.82, 0.09, 1.66)
  if (engine) {
    // Boiler, chimney and headlamp
    pole(body, paint, -0.55, 0.29, 0, 0.72, 2.6).rotation.z = Math.PI / 2
    for (const x of [-1.77, -1.41, -0.33, 0.36]) {
      ring(body, brass, x, 0.29, 0, 0.71, 0.052).rotation.y = Math.PI / 2
    }
    pole(body, ink, -1.2, 1.25, 0, 0.21, 0.77, 0.37)
    pole(body, brass, -1.2, 1.65, 0, 0.41, 0.12)
    oval(body, lit, -1.93, 0.32, 0, 0.24)
    glow(car, -2.1, 0.32, 0, 3.7)
    box(body, '#bd303b', 1.14, 0.62, 0, 1.35, 2.1, 1.54, 0.15)
    box(body, lit, 1.14, 0.91, 0, 0.94, 0.88, 1.58, 0.13)
    box(body, ink, 1.14, 1.75, 0, 1.78, 0.29, 1.99, 0.13)
    box(body, brass, 1.14, 1.6, 0, 1.75, .068, 2)
    box(body, ink, 1.14, .92, .8, .061, .87, .04)
    pole(body, brass, -.51, 1.09, 0, .21, .35)
    oval(body, brass, -.51, 1.25, 0, .209, .11, .209)
  } else {
    box(body, paint, 0, 0.48, 0, 3.67, 1.78, 1.6, 0.18)
    box(body, ink, 0, 1.44, 0, 3.93, 0.4, 1.88, 0.19)
    box(body, brass, 0, 1.26, 0, 3.83, 0.1, 1.78)
    box(body, brass, 0, 0.01, 0, 3.67, 0.08, 1.63)
    for (const x of [-1.21, -0.4, 0.4, 1.21]) {
      box(body, brass, x, 0.64, 0, 0.7, 0.96, 1.64, 0.12)
      box(body, lit, x, 0.64, 0, 0.57, 0.83, 1.67, 0.11)
      box(body, '#693b32', x, .863, .851, .586, .041, .044)
      box(body, '#693b32', x, .966, .851, .038, .209, .044)
      box(body, brass, x, .193, .842, .77, .074, .119, .026)
      for (const side of [-1,1]) {
        oval(body, brass, x + side*.31, -.19, .808, .031)
      }
      glow(car, x, 0.62, 0.87, 1.95, '#ffc840', 0.5)
    }
    box(body, ink, 0, 0.44, 0, 3.71, 1.63, 0.88, 0.14)
    oval(body, lit, 1.86, 0.77, 0, 0.05, 0.28, 0.28)
    glow(car, 1.93, 0.77, 0, 2)
    for (const x of [-1.27, 0, 1.27]) {
      box(body, brass, x, 1.48, 0, .054, .39, 1.892, .026)
      box(body, ink, x, 1.694, 0, .403, .133, .743, .05)
    }
    ring(body, brass, 1.875, .77, 0, .294, .044).rotation.y = Math.PI / 2
    for (const z of [-.64,.64]) box(body, brass, 1.838,.49,z,.05,1.49,.04)
  }
  batch(body)
  box(car, '#304060', 0, -.706, .953, 2.36, .097, .051, .025)
  for (const x of [-1.2, 1.2]) {
    const wheel = group(car, x, -0.65, 0.73)
    oval(wheel, ink, 0, 0, 0, 0.53, 0.53, 0.18)
    ring(wheel, brass, 0, 0, 0.15, 0.45, 0.065)
    oval(wheel, brass, 0, 0, 0.18, 0.12)
    for (let i = 0; i < 4; i++) box(wheel, brass, 0, 0, 0.16, 0.058, 0.9, 0.044).rotation.z = i * Math.PI / 4
    batch(wheel)
    wheel.name = 'wheel'
  }
  return car
}

export class CloudExpress {
  constructor() {
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(40, 1, 0.1, 100)
    this.scene = scene
    this.camera = camera
    nightSky(scene, camera, '#aa82c9')
    scene.fog = new T.FogExp2('#7467b3', 0.014)
    this.cars = ['#126e74', '#2d70b7', '#249874', '#ea243a'].map((paint, i) =>
      carriage(scene, paint, i === 0))
    this.reflect = reflection(scene, this.cars, -0.88)
    this.bridge = group(scene)
    const glass = new T.MeshBasicMaterial({ color: '#7cbce6', transparent: true, opacity: 0.53 })
    box(this.bridge, glass, 0, -2.67, 1.5, 80, 3.57, 0.05)
    box(this.bridge, '!#b9f5ff', 0, -0.88, 1.5, 80, 0.081, 0.12)
    box(this.bridge, brass, 0, -1.01, 1.5, 80, 0.09, 0.12)
    this.clouds = group(scene)
    for (let layer = 0; layer < 3; layer++) {
      for (let i = -16; i <= 16; i++) {
        const y = -5.6 + random() * 1.5 - layer * 1.6
        const z = 4 - layer * 12 - random() * 4
        const radius = 1.7 + random() * 1.8
        oval(this.clouds, ['#484d96', '#8f82c0', '#cfb6ed'][layer], i * 2.7, y, z,
          radius * 1.7, radius, radius, true)
      }
    }
    batch(this.clouds)
    this.puffs = Array.from({ length: 8 }, () => {
      const puff = group(scene)
      for (let i = 0; i < 5; i++) {
        oval(puff, '#dfcef5', .51*Math.cos(i*2.4), .42*Math.sin(i*2.4), .05*i, .64, .59, .61, true)
      }
      batch(puff)
      return puff
    })
    this.dust = group(scene)
    for (let i = 0; i < 115; i++) {
      oval(this.dust, lit, random() * 26 - 13, -1.25 - random() ** 3, random() * 2 - 1,
        0.03 + random() * 0.23, 0.026, 0.026, true)
    }
    batch(this.dust)
  }
  draw(step, elapsed, world) {
    const { camera, scene } = this
    const title = step === 'preview'
    // Keep all three cars in the frame until the lookout answers.
    const counting = step === 'express' || step === 'cars'
    let t = 3
    if (step === 'express') t = Math.min(elapsed, 3)
    if (step === 'runaway') t += elapsed
    if (title) t += 4.5 + elapsed
    const split = Math.max(t - 3, 0)
    const close = T.MathUtils.smoothstep(split, 0, 4.5)
    camera.aspect = world.camera.aspect
    const framing = Math.max(1, 1.58 / camera.aspect)
    camera.position.set(0, -1.66 * (1 - close), (17 - 7 * close) * framing)
    camera.fov = 40
    camera.updateProjectionMatrix()
    this.clouds.position.x = t * 0.8
    this.clouds.position.y = -2.85 * (1 - close)
    const lead = -1.2 - t * 1.7 - split * 2.3
    this.cars.forEach((car, i) => {
      const red = i === 3
      const lastCar = 6.3 + split * 2.8
      const x = red && split ? lastCar : lead + i * 4.2
      car.position.x = x - close * lastCar
      car.position.y = Math.sin((step === 'cars' ? t + elapsed : t) * 2.1 - i * 0.8) * 0.09 + 0.36
      if (red) {
        car.position.y += 1.28 * Math.sin(close * Math.PI) - 0.9 * close
        car.rotation.y = -0.52 * close
      }
      car.rotation.z = 0.06 * Math.cos(t * 2.1 - i * 0.8)
      for (const child of car.children) {
        if (child.name === 'wheel') child.rotation.z = red && split ? 13.2 - split * 6 : t * 4.4
      }
    })
    this.bridge.visible = counting || close < 0.55
    this.reflect(this.bridge.visible)
    this.puffs.forEach((puff, i) => {
      const age = (i / this.puffs.length + t * 0.41) % 1
      const curl = Math.sin(age * 17 + t * 2)
      puff.position.set(this.cars[0].position.x - 1.2 + age * 6, 2 + Math.sqrt(age) * 2.5 + curl * 0.26, 0)
      puff.scale.setScalar(0.12 + Math.sin(age * Math.PI) * 0.52)
    })
    this.dust.position.x = title ? 8 - elapsed * 3 : (t % 2) * 1.4
    this.dust.position.y = -close
    world.render(scene, camera, 'train')
  }
}
