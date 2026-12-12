import * as T from 'three'
import { batch, box, brass, cord, glow, group, navy, oval, pole, random, ring, shadow } from './art.js'
import { timber } from './surfaces.js'

const { sin, cos, PI } = Math

export function createOcean(scene) {
  scene.fog = new T.FogExp2(0x2598b1, 0.043)
  const sun = new T.DirectionalLight(0xffe8ba, 2.16)
  sun.position.set(-4, 8, 4)
  const rim = new T.DirectionalLight(0x95faff, 2.35)
  rim.position.set(2, 3, -4)
  const ambient = new T.HemisphereLight(0xc9f5ff, 0x94a4d3, 1.85)
  scene.add(ambient, sun, rim)
  return { ocean: water(scene), ambient, sun }
}

// The water follows the distant horizon. Sand and reef stay in world space.
function water(scene) {
  const time = { value: 0 }
  const sky = new T.Mesh(
    new T.SphereGeometry(75, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time },
      vertexShader: `
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 direction;
      uniform float time;
      void main(){
        vec3 d=normalize(direction);
        vec2 p=d.xy/max(.2,-d.z);
        float angle=atan(p.x+.32,1.05-p.y);
        float rays=sin(angle*26.+sin(time*.38))+sin(angle*63.+time*.47)+.47*sin(angle*127.-time*.2);
        float surface=smoothstep(.29,.68,d.y);
        vec2 uv=d.xz/max(.08,d.y);
        float ripple=sin(uv.y*48.+time+sin(uv.x*18.))+sin(uv.x*24.+uv.y*39.-time);
        vec3 col=mix(vec3(.004,.118,.28),vec3(.022,.63,.79),smoothstep(-.38,.6,d.y));
        col+=vec3(.05,.15,.13)*max(0.,rays)*smoothstep(-.48,.63,d.y);
        col+=vec3(.35,.46,.43)*surface*(1.+.45*ripple);
        col+=vec3(.53,.48,.35)*exp(-3.3*length(p-vec2(-.32,.56)));
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  )
  sky.renderOrder = -10
  scene.add(sky)
  const sand = new T.MeshStandardMaterial({ color: 0x9adace, roughness: 0.86 })
  sand.onBeforeCompile = (shader) => {
    shader.uniforms.time = time
    shader.fragmentShader =
      'uniform float time;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      // UVs run along the seabed, independent of the moving camera.
      vec2 p=sandUV*120.;
      float a=sin(p.x*2.3+cos(p.y*1.7+time*.67))+cos(p.y*2.6+sin(p.x*2.1+time*.52));
      float b=sin(p.y*4.5+sin(p.x*2.8+time*.8));
      diffuseColor.rgb*=.62+.08*b+.49*exp(-9.*abs(a+.38*b));
    `,
      )
    shader.vertexShader =
      'varying vec2 sandUV;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n sandUV=uv;')
    shader.fragmentShader = 'varying vec2 sandUV;\n' + shader.fragmentShader
  }
  const floor = new T.Mesh(new T.PlaneGeometry(120, 240), sand)
  floor.rotation.x = -PI / 2
  floor.position.set(0, -3.6, -80)
  scene.add(floor)
  const points = []
  for (let i = 0; i < 960; i++) points.push(random() * 32 - 16, random() * 16 - 7, random() * 42 - 22)
  const dust = new T.BufferGeometry()
  dust.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 0.036,
      color: 0xccffff,
      opacity: 0.54,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(motes)
  return (clock, camera) => {
    time.value = clock
    sky.position.copy(camera.position)
    motes.position.set(0.32 * sin(clock), 0.6 * sin(clock * 0.5), Math.floor(camera.position.z / 20) * 20)
  }
}

// Each cluster is built once and shared along the reef and the wreck.
function coralGarden(color) {
  const root = new T.Group()
  for (let i = 0; i < 7; i++) {
    const x = random() * 2 - 1,
      z = random() - 0.5
    oval(
      root,
      i % 2 ? '#345878' : '#246578',
      x,
      0.13,
      z,
      0.38 + random() * 0.38,
      0.28 + random() * 0.6,
      0.62,
      true,
    )
    oval(root, '#36a493', x, 0.48, z, 0.42, 0.19, 0.45, true)
  }
  function branch(parent, length, width, depth) {
    pole(parent, color, 0, length / 2, 0, width, length, width * 0.72, 7)
    oval(parent, depth ? '#ff9e6e' : '#ffdea0', 0, length, 0, width * 0.76, width * 0.88, width * 0.76, true)
    if (!depth) return
    for (const side of [-1, 1]) {
      const next = group(parent, 0, length * (side > 0 ? 0.66 : 1), 0)
      next.rotation.z = side * (0.26 + random() * 0.58)
      next.rotation.x = (random() - 0.5) * 0.7
      branch(next, length * (0.55 + random() * 0.27), width * 0.71, depth - 1)
    }
  }
  for (let i = 0; i < 3; i++) {
    const fan = group(root, i * 0.75 - 0.75, 0.36, random() - 0.5)
    fan.rotation.z = (1 - i) * 0.37
    branch(fan, 0.46 + random() * 0.42, 0.11, 3)
  }
  for (let i = 0; i < 7; i++) {
    const tube = group(root, 0.15 + random() * 0.66, 0.26, 0.48 + random() * 0.34)
    const h = 0.45 + random() * 0.6
    tube.rotation.z = random() - 0.5
    pole(tube, '#eb7646', 0, h / 2, 0, 0.09, h, 0.14, 10)
    ring(tube, brass, 0, h, 0, 0.13, 0.028).rotation.x = PI / 2
    oval(tube, '#8d3532', 0, h + 0.001, 0, 0.114, 0.014, 0.114, true)
  }
  for (let i = 0; i < 11; i++) {
    const leaf = oval(
      root,
      i % 2 ? '#86cf62' : '#12ac98',
      -0.72 + random() * 0.5,
      0.62,
      random() * 0.6,
      0.097,
      0.26 + random() * 0.73,
      0.09,
      true,
    )
    leaf.rotation.z = random() * 1.7 - 0.65
    leaf.rotation.x = random() - 0.5
  }
  batch(root)
  return root
}

export function reef(scene) {
  const gardens = ['#fa456a', '#fd8a3c', '#ac65ff'].map(coralGarden)
  function plant(parent, x, y, z, size, i) {
    const garden = gardens[i % gardens.length].clone()
    garden.position.set(x, y, z)
    garden.rotation.y = random() - 0.5
    garden.scale.setScalar(size)
    parent.add(garden)
  }
  const coast = group(scene)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const z = -4.6 - i * 2.25
      const x = sign * (4.9 + random() * 1.4 + i * 0.44)
      const height = 0.6 + random() * (i < 3 ? 1.6 : 4.5)
      oval(coast, i % 2 ? '#285e79' : '#284e70', x, -3.65, z, 2.6, height, 2.6, true)
      if (i < 8) plant(coast, x, -3.83 + height, z, 1 + random() * 0.92, i)
      if (i < 5) plant(coast, x * 0.61, -3.58, z + 0.3, 0.58 + random() * 0.88, i + 1)
      shadow(coast, x * 0.61, -3.58, z, 6, 4)
    }
  }
  const wreck = group(coast, 1.5, -2.9, -19)
  wreck.rotation.set(0.06, -0.53, 0.2)
  const hull = group(wreck)
  for (let i = 0; i < 8; i++) box(hull, i % 2 ? '#9b5746' : '#723f3e', 0, i * 0.51, 0, 12 + i * 0.72, 0.49, 4)
  for (let i = -3; i <= 3; i++) {
    ring(hull, brass, i * 2.1, 2.4, 2.12, 0.52, 0.103)
    oval(hull, navy, i * 2.1, 2.4, 2.04, 0.47, 0.47, 0.1)
    box(hull, '#402b37', i * 2.1 + 1, 2, 2.08, 0.13, 4, 0.12)
  }
  for (const side of [-1, 1]) {
    const x = side * 4
    pole(hull, '#824834', x, 6, 0, 0.2, 10, 0.12)
    box(hull, '#713b37', x, 9, 0, 5, 0.17, 0.24)
    cord(
      hull,
      '#2b3950',
      [
        [x, 10, 0],
        [side * 6, 6, 1],
        [side * 8, 3.6, 2],
      ],
      0.045,
    )
    cord(
      hull,
      navy,
      [
        [x, 9, 0],
        [x * 0.52, 5.5, 1],
        [0, 3.8, 1],
      ],
      0.045,
    )
  }
  batch(hull)
  for (let i = 0; i < 7; i++) plant(wreck, i * 2.4 - 7, 3.68, 1, 0.55 + random() * 0.47, i)
  return { coast, plant }
}

export function portholes(scene, plant) {
  const root = group(scene, 0, 0.48, -7)
  const frame = group(root)
  const wall = new T.Shape()
  wall.moveTo(-16, -6)
  wall.lineTo(16, -6)
  wall.lineTo(16, 7)
  wall.lineTo(-16, 7)
  wall.closePath()
  const spacing = 3.65
  const leaves = group(root, 0, 1.37, 0)
  const rope = new T.MeshStandardMaterial({ color: 0x553429, transparent: true })
  for (const x of [-spacing, 0, spacing]) {
    const hole = new T.Path()
    hole.absarc(x, 0, 1.32, 0, 2 * PI, false)
    wall.holes.push(hole)
    ring(frame, navy, x, 0, 0.02, 1.46, 0.22)
    ring(frame, brass, x, 0, 0.16, 1.4, 0.12)
    ring(frame, '#ffdc81', x, 0, 0.26, 1.31, 0.033)
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8
      oval(frame, '#a35326', x + cos(a) * 1.42, sin(a) * 1.42, 0.28, 0.067, 0.067, 0.045, true)
    }
    for (const y of [-1.78, 1.78]) box(frame, '#60363b', x, y, 0.03, 3.7, 0.23, 0.19)
    plant(root, x - 0.94, -2.76, 0.69, 0.58, x === 0 ? 1 : 2)
    const girder = x + spacing * 0.5
    box(frame, '#413243', girder, 0, 0.12, 0.24, 9, 0.31)
    for (const y of [-1.78, 1.78]) box(frame, brass, girder, y, 0.22, 0.32, 0.44, 0.31)
  }
  const wood = timber('#985136')
  wood.map.repeat.set(0.24, 0.14)
  for (const y of [-3.35, -2.64, -2.03, 2.05, 2.69, 3.33]) {
    box(frame, '#472e38', 0, y, 0, 32, 0.036, 0.075)
  }
  const boards = new T.Mesh(
    new T.ExtrudeGeometry(wall, { depth: 0.27, bevelEnabled: false, curveSegments: 32 }),
    wood,
  )
  boards.position.z = -0.29
  root.add(boards)
  for (let i = -3; i <= 3; i++)
    box(frame, i % 2 ? '#764339' : '#9b603c', -spacing, i * 0.41, -0.35, 3.48, 0.38, 0.23, 0.13)
  for (let i = 0; i < 28; i++) {
    const side = i % 2 ? 1 : -1
    const x = side * (0.2 + random() * 1.05)
    const height = Math.sqrt(1.67 - x * x)
    const leaf = group(leaves, x, -1.37 - height, -0.14 + random() * 0.18)
    leaf.rotation.z = side * 0.12
    oval(leaf, i % 2 ? '#309c5e' : '#228354', 0, height, 0, 0.136, height * (0.66 + random() * 0.48), 0.08)
    cord(
      leaf,
      '#91ce56',
      [
        [0, 0, 0.04],
        [0.03, height, 0.08],
        [0, height * 1.65, 0.04],
      ],
      0.016,
    )
  }
  for (const side of [-1, 1]) {
    const net = group(root, spacing, 0, 0.035)
    net.rotation.z = (side * PI) / 4
    for (let i = -5; i <= 5; i++) {
      const h = 2 * Math.sqrt(1.76 - (i * 0.24) ** 2)
      pole(net, rope, i * 0.24, 0, 0, 0.026, h, 0.026, 6)
    }
  }
  batch(leaves)
  batch(frame)
  const bubbles = []
  for (let i = 0; i < 13; i++) {
    const bubble = group(root)
    ring(bubble, '!#bfffff', 0, 0, 0, 0.052, 0.005)
    oval(bubble, '!#ffffff', -0.019, 0.027, 0, 0.013)
    bubbles.push(bubble)
  }
  const flare = glow(root, 0, 0, 0.33, 5, '#fff4c4')
  const plane = new T.Plane(new T.Vector3(0, 0, 1), -root.position.z)
  const at = new T.Vector3()
  return {
    root,
    spacing,
    pick(ray) {
      if (!ray.intersectPlane(plane, at)) return null
      at.sub(root.position)
      const lane = Math.round(at.x / spacing)
      const offset = (at.x - lane * spacing) / 1.32
      if (Math.abs(lane) > 1 || Math.hypot(offset, at.y / 1.32) > 1.24) return null
      return { index: lane + 1, offset: Math.abs(offset) }
    },
    update(s, dt) {
      const open = s.art === 'open' || s.art === 'afraid' || s.id === 'board'
      const angle = s.art === 'open' ? T.MathUtils.smoothstep(s.elapsed, 0, 1.55) : 1
      leaves.rotation.x = open ? -2.3 * angle : 0.03 * sin(s.clock * 2)
      rope.opacity = T.MathUtils.damp(rope.opacity, s.net ? 1 : 0.068, 8, dt)
      flare.material.opacity = open ? 0.48 * angle : 0.08
      bubbles.forEach((bubble, i) => {
        const p = (s.clock * 0.32 + i / 13) % 1
        bubble.visible = !open
        bubble.position.set(0.092 * sin(17 * p + i), p * 1.89 - 0.57, 0.32 + p * 0.28)
        bubble.scale.setScalar((0.72 + 0.31 * cos(i * 2)) * sin(p * PI))
      })
    },
  }
}
