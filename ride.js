import * as T from 'three'
import { group, oval, box, ring, pole, glow, batch, random, brass } from './art.js'
import { wheel, pine, house } from './world.js'
import { gripWheel } from './lookout.js'

const gates = [
  { distance: 66, x: -3.6 },
  { distance: 143, x: 3.6 },
  { distance: 224, x: -3.6 },
  { distance: 308, x: 0 },
]
const finish = 455
const center = (d) => 7 * Math.sin(d / 25)
const slope = (d) => 0.28 * Math.cos(d / 25)
const { clamp, smoothstep } = T.MathUtils

// The moon and stars follow the camera so the banks move against a distant sky.
export function nightSky(scene, camera, horizon) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const sky = ctx.createLinearGradient(0, 0, 0, 1024)
  sky.addColorStop(0, '#091331')
  sky.addColorStop(0.39, '#263e81')
  sky.addColorStop(0.53, horizon)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 2048, 1024)
  for (let i = 0; i < 3000; i++) {
    ctx.fillStyle = i % 3 ? '#fff5b9' : '#b1eaff'
    ctx.beginPath()
    ctx.arc(random() * 2048, random() * 500, random() ** 4 * 1.9 + 0.38, 0, Math.PI * 2)
    ctx.fill()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const dome = new T.Mesh(
    new T.SphereGeometry(85, 48, 32),
    new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false }),
  )
  camera.add(dome)
  const moon = oval(camera, new T.MeshBasicMaterial({ color: '#fff4bb', fog: false }), -14, 15, -58, 5)
  glow(moon, 0, 0, 0, 6.5, '#ffe198', 0.6)
  scene.add(camera)
  scene.add(new T.HemisphereLight('#e9edff', '#a893d5', 1.45))
  const sun = new T.DirectionalLight('#ffce84', 2.4)
  sun.position.set(-6, 8, 4)
  scene.add(sun)
}

function river(scene) {
  const water = new T.PlaneGeometry(58, 560, 1, 560)
  water.rotateX(-Math.PI / 2)
  water.translate(0, 0, -250)
  // A crest at the end lifts the boat off the river.
  const points = water.attributes.position
  for (let i = 0; i < points.count; i++) {
    const d = -points.getZ(i)
    points.setY(i, 2.7 * smoothstep(d, 372, 389) * (1 - smoothstep(d, 389, 394)))
  }
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 p;
      uniform float time;
      void main(){
        float x=p.x+7.*sin(p.z/25.);
        float z=p.z-time*3.;
        float wave=sin(2.*z+sin(3.*x+time))+0.55*sin(3.8*z+x);
        float shine=pow(max(0.,1.-abs(x*.11+.21+.09*wave)),5.);
        vec3 color=mix(vec3(.008,.069,.19),vec3(.025,.37,.48),.55+.32*wave);
        color+=shine*vec3(1.,.52,.19)*(.58+.5*wave);
        float ribbon=abs(x+.13*wave+.6*sin(z*.4));
        color+=vec3(.23,.85,1.)*smoothstep(6.,8.5,ribbon);
        color+=vec3(.94,.82,.44)*smoothstep(1.1,1.52,wave);
        color+=vec3(.5,.93,1.)*smoothstep(1.45,2.69,p.y);
        color=mix(color,vec3(.55,.33,.45),smoothstep(30.,84.,length(p-cameraPosition)));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  scene.add(new T.Mesh(water, material))
  for (let start = 0; start < 520; start += 25) {
    const bank = group(scene)
    for (let d = start; d < start + 25; d += 5) {
      for (const side of [-1, 1]) {
        const x = center(d) + side * (12 + random() * 1.5)
        oval(bank, '#153b51', x, -0.5, -d, 5, 3.5, 5, true)
        oval(bank, '#23385b', x + side * 10, -1, -d, 8, 7 + random() * 16, 9, true)
        pine(bank, x, 2.2, -d, random() * 2.8 + 1.1)
        if (d % 15 === 0 || d > finish) house(bank, x - side * 2.9, 1.6, -d, 1.25)
        const post = center(d) + side * 7.8
        pole(bank, '#713640', post, 0.65, -d, 0.1, 1.5)
        oval(bank, '!#fff58d', post, 1.55, -d, 0.26, 0.4, 0.26, true)
        glow(scene, post, 1.55, -d, 2.8)
        box(bank, '!#88f6ff', post - side * 0.8, 0.06, -d, 0.13, 0.08, 3.9).rotation.y = -slope(d)
      }
    }
    batch(bank)
  }
  const port = group(scene)
  for (let i = -4; i <= 4; i++) {
    const x = center(finish) + i * 3.7
    oval(port, '#1d5260', x, 0, -471, 5, 1.6, 6, true)
    house(port, x, 1.3, -471, 1.6)
  }
  batch(port)
  return material.uniforms.time
}

function twinBridges(scene, distance) {
  const span = group(scene, center(distance), 0, -distance)
  for (const side of [-1, 1]) {
    const deck = group(span, side * 3.6, 0, 0)
    box(deck, '#964044', 0, 5.45, 0, 7.2, 0.59, 2.2)
    for (const y of [5.25, 6.4]) box(deck, brass, 0, y, 1.1, 7.2, 0.1, 0.11)
    for (let i = -3; i <= 3; i++) {
      pole(deck, '#be5242', i, 6.06, 1.05, 0.077, 0.72)
      oval(deck, '!#ffefac', i, 6.54, 1.05, 0.106)
    }
    pole(deck, '#5e4051', side * 3.48, 2.7, 0, 0.46, 5.5)
  }
  pole(span, '#784155', 0, 2.73, 0, 0.28, 5.4)
  batch(span)
  return span
}

function lightRing(scene, gate) {
  const hoop = group(scene, center(gate.distance) + gate.x, 1.8, -gate.distance)
  hoop.rotation.y = -slope(gate.distance)
  ring(hoop, '!#ffae26', 0, 0, 0, 2.65, 0.16)
  ring(hoop, '!#ffffbe', 0, 0, 0.1, 2.57, 0.106)
  ring(hoop, brass, 0, 0, 0, 3.02, 0.044)
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8
    const x = Math.sin(angle) * 3.02
    const y = Math.cos(angle) * 3.02
    box(hoop, '!#fff7a0', x, y, 0, 0.23, 0.23, 0.23).rotation.z = Math.PI / 4
  }
  batch(hoop)
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8
    glow(hoop, Math.sin(angle) * 2.65, Math.cos(angle) * 2.65, 0.2, 2.6)
  }
  return hoop
}

function spray(camera) {
  const points = []
  for (let i = 0; i < 220; i++) {
    const x = (i % 2 ? -1 : 1) * (1.5 + random() * 4)
    const y = random() ** 3 * 5 - 1.65
    const z = random() * 12
    points.push(x, y, z, x, y, z)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const streaks = new T.LineSegments(geometry, new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { distance: { value: 0 }, boost: { value: 0 } },
    vertexShader: `uniform float distance;
      uniform float boost;
      void main(){
        vec3 p=position;
        p.z=mod(p.z+distance,12.)-13.+float(gl_VertexID%2)*(.55+boost);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `uniform float boost;
      void main(){ gl_FragColor=vec4(.72,.95,1.,.32+boost*.55); }`,
  }))
  streaks.frustumCulled = false
  camera.add(streaks)
  return streaks
}

export class MoonRide {
  constructor() {
    this.scene = new T.Scene()
    this.scene.fog = new T.FogExp2('#c599b4', 0.027)
    this.camera = new T.PerspectiveCamera(65, 1, 0.08, 100)
    nightSky(this.scene, this.camera, '#fca97e')
    this.waterTime = river(this.scene)
    this.hoops = gates.map((gate) => lightRing(this.scene, gate))
    this.bridges = twinBridges(this.scene, gates[0].distance)
    this.streaks = spray(this.camera)
    this.helm = wheel(this.camera, 0, -0.76, -1.18, 0.48)
    gripWheel(this.helm)
  }
  reset() {
    this.distance = 0
    this.speed = 0
    this.waterTime.value = 0
    this.x = 0
    this.bank = 0
    this.next = 0
    this.score = 0
    this.boost = 0
  }
  get target() {
    return gates[this.next]?.x ?? 0
  }
  get remaining() {
    return Math.ceil(finish - this.distance)
  }
  update(dt, steering, forward, elapsed, world) {
    const { camera, scene } = this
    // Waiting at the helm must not build up speed or spend a ring boost.
    if (forward) {
      this.boost = Math.max(0, this.boost - dt * 0.62)
      this.speed = (17 + 9 * smoothstep(this.distance, 0, 140) + this.boost * 11)
        * (1 - 0.74 * smoothstep(this.distance, 425, finish))
    } else {
      this.speed = 0
    }
    const previousX = this.x
    if (forward) this.x = clamp(this.x + steering * dt * 6.4, -5.1, 5.1)
    this.bank = T.MathUtils.damp(this.bank, steering, 6, dt)
    const advance = Math.min(this.speed * dt, finish - this.distance)
    this.distance += advance
    const d = this.distance
    this.bridges.visible = d < gates[0].distance - 0.65
    const gate = gates[this.next]
    let event
    if (advance > 0 && gate && d >= gate.distance) {
      // Judge at the crossing even when a slow frame overshoots the ring.
      const x = T.MathUtils.lerp(this.x, previousX, (d - gate.distance) / advance)
      const hit = Math.abs(gate.x - x) < 2.15
      if (hit) {
        this.score++
        this.boost = 1
      }
      this.next++
      event = hit ? 'boost' : 'miss'
    }
    this.hoops.forEach((hoop, i) => {
      hoop.visible = i === this.next
      hoop.rotation.z = elapsed * 0.88
    })
    this.waterTime.value += dt * (forward ? 1 : 0.08)
    const jump = clamp((d - 389) / 44, 0, 1)
    const height = 2.7 * smoothstep(d, 372, 389) * (1 - jump) + 6 * Math.sin(jump * Math.PI)
    camera.aspect = world.camera.aspect
    const fov = 56 + this.speed * 0.61 + (camera.aspect < 1 ? 12 : 0)
    camera.fov = T.MathUtils.damp(camera.fov, fov, 8, dt)
    camera.updateProjectionMatrix()
    const bob = forward ? 0.046 * Math.sin(elapsed * 14) : 0.025 * Math.sin(elapsed * 2)
    camera.position.set(center(d) + this.x, 1.85 + height + bob, -d)
    camera.lookAt(center(d + 14) + this.x, 1.9 + height * 0.48, -d - 14)
    camera.rotateZ((forward ? -this.bank * 0.105 : 0) + slope(d + 35) * 0.15)
    this.helm.rotation.z = -this.bank * 0.85
    this.streaks.visible = forward
    this.streaks.material.uniforms.distance.value = d
    this.streaks.material.uniforms.boost.value = this.boost
    world.renderer.render(scene, camera)
    if (d >= finish) return 'arrived'
    if (d >= 433 && d - advance < 433) return 'splash'
    return event
  }
}
