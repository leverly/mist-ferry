import * as T from 'three'
import { cast } from './cast.js'
import { coatMaterial, ink, storyMaterial, knit } from './surfaces.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

let seed = Number(new URLSearchParams(location.search).get('seed')) || 1923
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

const materials = new Map()
export function material(color) {
  if (color.isMaterial) return color
  if (!materials.has(color)) {
    const unlit = color.startsWith('!')
    const mat = unlit
      ? new T.MeshBasicMaterial({ color: color.slice(1) })
      : new T.MeshStandardMaterial({ color, roughness: 0.78 })
    materials.set(color, mat)
  }
  return materials.get(color)
}

export function group(parent, x = 0, y = 0, z = 0) {
  const child = new T.Group()
  child.position.set(x, y, z)
  parent.add(child)
  return child
}

// Share geometry and materials with the cast. Copy their current pose beneath
// the surface so a wave, blink or wheel turn has a matching reflection.
export function reflection(parent, objects, surfaceY = 0) {
  const mirror = group(parent, 0, 2 * surfaceY, 0)
  mirror.scale.y = -1
  const pairs = []
  for (const object of objects) {
    const copy = object.clone()
    const originals = []
    object.traverse((node) => originals.push(node))
    let index = 0
    copy.traverse((node) => pairs.push([originals[index++], node]))
    mirror.add(copy)
  }
  mirror.visible = false
  return (visible) => {
    mirror.visible = visible
    if (!visible) return
    for (const [source, copy] of pairs) {
      copy.position.copy(source.position)
      copy.quaternion.copy(source.quaternion)
      copy.scale.copy(source.scale)
      copy.visible = source.visible && !source.isSprite
    }
  }
}
function mesh(parent, geo, color, x, y, z) {
  const obj = new T.Mesh(geo, material(color))
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
const sphere = new T.SphereGeometry(1, 24, 16)
const pebble = new T.SphereGeometry(1, 10, 7)
export function oval(parent, color, x, y, z, w, h = w, d = w, low = false) {
  const o = mesh(parent, low ? pebble : sphere, color, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function box(parent, color, x, y, z, w, h, d, r = 0) {
  const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)
  return mesh(parent, geo, color, x, y, z)
}
export function pole(parent, color, x, y, z, r, h, top = r, sides = 16) {
  return mesh(parent, new T.CylinderGeometry(top, r, h, sides), color, x, y, z)
}
export function ring(parent, color, x, y, z, r, t) {
  return mesh(parent, new T.TorusGeometry(r, t, 8, 48), color, x, y, z)
}
export function cord(parent, color, points, r = 0.018) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return mesh(parent, new T.TubeGeometry(curve, 18, r, 6, false), color, 0, 0, 0)
}

// Combine fixed scenery by material and region so distant banks can be culled.
const litColors = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
const glowColors = new T.MeshBasicMaterial({ vertexColors: true })
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const batches = new Map()
  root.traverse((o) => {
    if (!o.isMesh) return
    const geo = o.geometry.clone()
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
    const mat = o.material.isMeshBasicMaterial ? glowColors : litColors
    const count = geo.getAttribute('position').count
    const colors = new Float32Array(3 * count)
    for (let i = 0; i < count; i++) o.material.color.toArray(colors, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(geo)
  })
  root.clear()
  batches.forEach((geos, mat) => root.add(new T.Mesh(mergeGeometries(geos), mat)))
}

function haloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [pos, a] of [
    [0, 1],
    [0.1, 0.78],
    [0.26, 0.34],
    [0.55, 0.1],
    [1, 0],
  ])
    grad.addColorStop(pos, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}
export const glowMap = haloTexture()
export function glow(parent, x, y, z, size, color = '#ff932f', opacity = 0.8) {
  const o = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      color,
      transparent: true,
      opacity,
      fog: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  o.scale.setScalar(size)
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
export function shadow(parent, x, y, z, w, d) {
  const s = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      map: glowMap,
      color: '#120b26',
      transparent: true,
      opacity: 0.93,
      depthWrite: false,
    }),
  )
  s.rotation.x = -Math.PI / 2
  s.position.set(x, y, z)
  parent.add(s)
}

export const brass = '#f6ac40',
  navy = '#173155',
  red = '#c43822',
  cream = '#ffe3ac'
export function lantern(parent, x, y, z, size = 1) {
  const l = group(parent, x, y, z)
  l.scale.setScalar(size)
  for (const sign of [-1, 1]) {
    pole(l, navy, 0, sign * 0.25, 0, 0.24, 0.09, 0.21)
    pole(l, brass, 0, sign * 0.205, 0, 0.22, 0.03)
    for (const side of [-1, 1]) pole(l, brass, sign * 0.14, 0, side * 0.14, 0.018, 0.46)
  }
  pole(l, navy, 0, 0.34, 0, 0.24, 0.1, 0.12)
  oval(l, '!#fff79a', 0, 0, 0, 0.195, 0.27, 0.195)
  ring(l, brass, 0, 0.45, 0, 0.106, 0.022)
  glow(l, 0, 0, 0.16, 2.6)
  return l
}

function anchor(g, x, y, z) {
  ring(g, brass, x, y + 0.09, z, 0.044, 0.014)
  cord(
    g,
    brass,
    [
      [x, y + 0.05, z],
      [x, y - 0.04, z],
      [x, y - 0.13, z],
    ],
    0.017,
  )
  cord(
    g,
    brass,
    [
      [x - 0.126, y - 0.036, z],
      [x, y - 0.13, z],
      [x + 0.126, y - 0.036, z],
    ],
    0.019,
  )
  cord(
    g,
    brass,
    [
      [x - 0.08, y + 0.014, z],
      [x, y + 0.014, z],
      [x + 0.08, y + 0.014, z],
    ],
    0.013,
  )
}
function cap(h) {
  const hat = group(h, 0, 0.65, 0)
  hat.rotation.set(-0.13, 0, -0.105)
  oval(hat, navy, 0, 0.035, 0.3, 0.77, 0.093, 0.65)
  cord(
    hat,
    brass,
    [
      [-0.65, 0.042, 0.59],
      [-0.39, 0.02, 0.84],
      [0, 0.02, 0.924],
      [0.39, 0.02, 0.84],
      [0.65, 0.042, 0.59],
    ],
    0.016,
  )
  pole(hat, navy, 0, 0.137, 0, 0.72, 0.26, 0.735, 48)
  pole(hat, brass, 0, 0.096, 0, 0.732, 0.045, 0.732, 48)
  oval(hat, '#fcf2d2', 0, 0.31, 0, 0.865, 0.273, 0.815)
  for (const side of [-1, 1]) oval(hat, brass, side * 0.589, 0.15, 0.45, 0.061)
  oval(hat, navy, 0, 0.24, 0.764, 0.202, 0.2, 0.066)
  ring(hat, brass, 0, 0.24, 0.789, 0.185, 0.014)
  anchor(hat, 0, 0.24, 0.834)
  batch(hat)
}
export const monkeyFur = '#50516c'
export const monkeyCoat = '#ff7025'
const furStyles = {
  monkey: { coat: monkeyFur },
  otter: { coat: '#b76a44', chest: '#ffe5cb', width: 1.015 },
  fox: { coat: '#f57333', chest: '#fff2dc', width: 0.94 },
  dot: { coat: '#efbfab', chest: '#fff6ec', width: 0.901 },
  pip: { coat: '#ac7967', chest: '#fff0dd', width: 0.92 },
}

// Project the peach markings onto the front hemisphere. The eyes, brows
// and smile have their own geometry so their poses can change independently.
function kikiHead(head) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const paint = canvas.getContext('2d')
  paint.fillStyle = monkeyFur
  paint.fillRect(0, 0, 512, 512)
  paint.fillStyle = '#ffe7da'
  paint.beginPath()
  paint.moveTo(256, 172)
  paint.bezierCurveTo(318, 65, 510, 177, 400, 312)
  paint.bezierCurveTo(418, 384, 334, 427, 256, 427)
  paint.bezierCurveTo(178, 427, 94, 384, 112, 312)
  paint.bezierCurveTo(2, 177, 194, 65, 256, 172)
  paint.fill()
  for (const x of [144, 368]) {
    const blush = paint.createRadialGradient(x, 333, 0, x, 333, 34)
    blush.addColorStop(0, '#ffb9b9')
    blush.addColorStop(1, '#ffa4a400')
    paint.fillStyle = blush
    paint.fillRect(x - 34, 299, 68, 68)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const geo = new T.SphereGeometry(1, 96, 80, -Math.PI / 2)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    // Sweep the crown into a single lock, continuous with the skull.
    const sweep = T.MathUtils.smoothstep(y, 0.66, 1) ** 2
    const px = x * 1.03 + 0.54 * sweep
    const py = y * 0.96 + sweep * (0.046 + x * 0.14)
    position.setXYZ(i, px, py, z * 0.83)
    const u = z < 0 ? Math.round(uv.getX(i)) : 0.5 + px / 2.25
    uv.setXY(i, u, 0.5 + py / 2.25)
  }
  geo.computeVertexNormals()
  mesh(head, geo, storyMaterial({ map }), 0, 0, 0)
  const smile = group(head, 0, -0.377, 0.762)
  const coral = storyMaterial({ color: '#e25154' })
  cord(smile, coral, [[-0.102, 0, 0.004], [0, -0.018, -0.002], [0.075, 0.001, 0.006], [0.106, 0.034, 0.02]], 0.015)
  oval(smile, coral, -0.102, 0, 0.004, 0.015)
  oval(smile, coral, 0.106, 0.034, 0.02, 0.015)
}

// A continuous head surface with a broad cheek plane and a tapered chin.
// The painted mask, eye sockets and muzzle are defined in face coordinates.
function sculptHead(head, kind) {
  const style = furStyles[kind]
  const geo = new T.SphereGeometry(1, 96, 64)
  const position = geo.attributes.position
  const colors = []
  const chest = new T.Color(style.chest)
  const base = new T.Color(style.coat)
  const rose = new T.Color('#ff868e')
  const smooth = T.MathUtils.smoothstep
  for (let i = 0; i < position.count; i++) {
    const px = position.getX(i),
      py = position.getY(i),
      pz = position.getZ(i)
    const cheek = Math.exp(-((py + 0.25) ** 2) / 0.073)
    const x = px * style.width * (0.947 + 0.107 * cheek - 0.048 * py)
    const y = py * (py > 0 ? 0.917 : 0.779)
    const ax = Math.abs(x)
    const socket = Math.exp(-(((ax - 0.39) / 0.247) ** 2 + ((y - 0.08) / 0.29) ** 2))
    const jaw = Math.exp(-((y + 0.27) ** 2) / 0.057)
    const z = pz * 0.804 + Math.max(0, pz) * (0.097 * jaw + 0.052 * cheek - 0.068 * socket)
    position.setXYZ(i, x, y, z)
    const col = base.clone()
    const face = smooth(pz, -0.21, 0.57)
    const stripe = kind === 'fox' ? 0.28 * ax ** 2 : kind === 'otter' ? 0.12 * ax ** 2 : 0.072 * ax
    const blaze =
      kind === 'pip'
        ? 0.64 * Math.exp((-ax * ax) / 0.018)
        : kind === 'dot'
          ? 0.49 * Math.exp((-ax * ax) / 0.044)
          : 0
    const mask = -0.24 + stripe + 0.14 * Math.exp((-ax * ax) / 0.059) + blaze
    col.lerp(chest, (1 - smooth(y, mask - 0.073, mask + 0.045)) * face)
    const blush = Math.exp(-(((ax - 0.58) / 0.23) ** 2 + ((y + 0.17) / 0.126) ** 2))
    col.lerp(rose, blush * face * 0.55)
    col.multiplyScalar(1 - 0.3 * smooth(-py, 0.51, 1))
    colors.push(col.r, col.g, col.b)
  }
  geo.computeVertexNormals()
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh(head, geo, coatMaterial, 0, 0, 0)
}
function tuft(parent, color, x, y, z, dx, dy, dz, width) {
  const direction = new T.Vector3(dx, dy, dz)
  const geometry = new T.SphereGeometry(1, 16, 14)
  const positions = geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const t = (positions.getY(i) + 1) * 0.5
    const r = width * (1.52 - 1.47 * t)
    positions.setXYZ(i, positions.getX(i) * r, direction.length() * t, positions.getZ(i) * r)
  }
  geometry.computeVertexNormals()
  const lock = mesh(parent, geometry, color, x, y, z)
  lock.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize())
  return lock
}
function makeEar(head, kind, s, fur) {
  const e = group(head, s * (kind === 'fox' ? 0.58 : 0.674), 0.473, -0.025)
  if (kind === 'fox') {
    const ear = pole(e, fur, 0, 0.34, 0, 0.41, 0.961, 0.056, 32)
    ear.scale.z = 0.73
    pole(e, '#562e2c', 0, 0.75, 0, 0.127, 0.16, 0.047, 24).scale.z = 0.76
    const inner = pole(e, '#ffae84', 0, 0.37, 0.14, 0.261, 0.663, 0.018, 24)
    inner.rotation.x = -0.236
    inner.scale.z = 0.45
  } else if (kind === 'monkey') {
    e.position.set(s * 0.974, -0.14, 0.045)
    oval(e, fur, 0, 0, 0, 0.253, 0.33, 0.174)
    oval(e, '#22253d', 0, 0, 0.098, 0.158, 0.231, 0.093)
  } else if (kind === 'otter') {
    oval(e, fur, 0, 0.045, 0, 0.267, 0.259, 0.175)
    oval(e, '#58261f', 0, 0.06, 0.118, 0.177, 0.169, 0.073)
    oval(e, '#bf6b53', 0, 0.021, 0.158, 0.113, 0.097, 0.043)
  } else {
    const flop = kind === 'pip' && s === 1
    oval(e, fur, 0, 0.454, 0, 0.234, 0.653, 0.166)
    oval(e, '#f59a91', 0, 0.5, 0.111, 0.144, 0.517, 0.092)
    if (flop) {
      const tip = group(e, 0, 0.984, 0)
      tip.rotation.x = 2.03
      oval(tip, fur, 0, 0.334, 0, 0.225, 0.484, 0.148)
    }
  }
  return e
}
function expression(h, kind) {
  const kiki = kind === 'monkey'
  const eyes = [], lids = [], brows = [], irises = []
  for (const s of [-1, 1]) {
    const eye = kiki ? group(h, s * 0.295, -0.132, 0.769) : group(h, s * 0.39, 0.066, 0.669)
    eyes.push(eye)
    eye.rotation.y = s * 0.28
    const lid = group(h, eye.position.x, eye.position.y, eye.position.z + 0.064)
    lid.rotation.y = eye.rotation.y
    cord(lid, ink, [[-0.139, 0.017, -0.024], [0, -0.023, 0], [0.139, 0.017, -0.024]], 0.014)
    lid.visible = false
    lids.push(lid)
    const socket = group(eye)
    if (kiki) socket.scale.setScalar(0.84)
    oval(socket, ink, 0, 0.017, -0.008, 0.19, 0.232, 0.089)
    oval(socket, '!#fffaf8', 0, 0, 0.008, 0.187, 0.226, 0.088)
    const iris = group(socket, -s * 0.017, -0.019, 0.088)
    irises.push(iris)
    oval(iris, ink, 0, 0, 0, 0.136, 0.174, 0.044)
    oval(iris, '!#ffffff', -0.049, 0.058, 0.042, 0.031, 0.037, 0.01)
    const brow = kiki ? group(h, s * 0.32, 0.24, 0.79) : group(h, s * 0.399, 0.37, 0.685)
    brows.push(brow)
    brow.rotation.y = s * 0.344
    const arc = group(brow)
    if (kiki) arc.scale.setScalar(0.78)
    cord(arc, ink, [[-0.104, 0, 0], [-0.055, 0.027, 0.007], [0.02, 0.03, 0.01], [0.104, -0.005, 0]], 0.019)
    oval(arc, ink, -0.104, 0, 0, 0.019)
    oval(arc, ink, 0.104, -0.005, 0, 0.019)
  }
  return { eyes, lids, irises, brows }
}

function face(h, kind) {
  const features = expression(h, kind)
  if (kind === 'monkey') {
    kikiHead(h)
    return features
  }
  const style = furStyles[kind]
  const isBunny = kind === 'pip' || kind === 'dot'
  sculptHead(h, kind)
  const detailing = group(h)
  for (const s of [-1, 1]) {
    if (kind === 'otter' || kind === 'fox') {
      for (let i = 0; i < 3; i++) {
        const dy = -0.019 - i * 0.119
        tuft(
          detailing,
          i === 2 ? style.chest : style.coat,
          s * 0.781,
          dy - 0.16,
          0.096,
          s * (0.345 - 0.04 * i),
          0.132 - 0.105 * i,
          -0.073,
          0.139,
        )
      }
    }
    const cheek = oval(detailing, style.chest, s * 0.235, -0.239, 0.837, 0.271, 0.164, 0.152)
    cheek.rotation.y = s * 0.28
    cheek.rotation.z = -s * 0.14
    for (let j = 0; j < 3; j++) {
      const y = -0.18 - j * 0.05
      oval(detailing, '#bd7145', s * (0.292 - 0.044 * (j % 2)), y, 0.967, 0.012)
      if (kind === 'otter') {
        cord(
          detailing,
          '#ffd99d',
          [
            [s * 0.34, y, 0.95],
            [s * 0.737, y + 0.046 - j * 0.033, 0.91],
            [s * (1.023 - j * 0.045), y + 0.148 - j * 0.106, 0.738],
          ],
          0.0055,
        )
      }
    }
  }
  const mouth = group(h, 0, -0.34, 0.891)
  const smile = new T.Shape()
  smile.moveTo(-0.235, 0)
  smile.quadraticCurveTo(0, -0.34, 0.235, 0.021)
  smile.quadraticCurveTo(0, -0.052, -0.235, 0)
  mesh(mouth, new T.ShapeGeometry(smile), '#531f23', 0, 0, 0.018)
  oval(mouth, '#f77e74', 0, -0.122, 0.026, 0.095, 0.035, 0.01)
  cord(
    mouth,
    '#662822',
    [
      [-0.24, 0.006, 0.022],
      [0, -0.034, 0.031],
      [0.243, 0.023, 0.017],
    ],
    0.014,
  )
  for (const s of [-1, 1]) {
    if (isBunny) box(mouth, '#fffdf7', s * 0.044, -0.079, 0.049, 0.083, 0.109, 0.04, 0.022)
    else oval(mouth, '#642b27', s * 0.227, 0.004, 0.022, 0.029, 0.019, 0.016)
  }
  const nose = oval(h, isBunny ? '#e56365' : ink, 0, -0.103, 0.966, isBunny ? 0.115 : 0.164, 0.107, 0.099)
  nose.geometry = sphere.clone()
  const p = nose.geometry.attributes.position
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + p.getY(i) * 0.36))
  nose.geometry.computeVertexNormals()
  oval(h, '!#ffdfbd', -0.034, -0.061, 1.055, 0.034, 0.012, 0.007)
  if (kind === 'dot') {
    const bow = group(detailing, -0.608, 0.645, 0.385)
    for (const s of [-1, 1])
      oval(bow, '#d82f56', s * 0.171, 0.045, 0, 0.203, 0.154, 0.107).rotation.z = s * 0.34
    oval(bow, '#ffba3e', 0, 0, 0.092, 0.112)
  }
  if (kind === 'pip') {
    for (const s of [-1, 1]) ring(detailing, '#13354b', s * 0.39, 0.071, 0.832, 0.276, 0.023)
    cord(
      detailing,
      '#13354b',
      [
        [-0.118, 0.073, 0.832],
        [0, 0.115, 0.851],
        [0.118, 0.073, 0.832],
      ],
      0.021,
    )
  }
  for (let j = 0; j < 3; j++)
    tuft(
      detailing,
      kind === 'fox' ? '#ff7c20' : style.coat,
      -0.19 + j * 0.15,
      0.641,
      0.413,
      0.209,
      0.31 + 0.093 * Math.sin(j * 2),
      -0.074,
      0.121,
    )
  batch(detailing)
  return { ...features, mouth }
}

export function animal(parent, role, x, y, z, size = 1) {
  const kind = cast[role].model
  const kiki = kind === 'monkey'
  const fur = furStyles[kind]?.coat ?? '#ffbb30'
  const coat = { monkey: monkeyCoat, otter: navy, dot: '#a33862', pip: '#3265a1', fox: '#247479', duck: fur }[
    kind
  ]
  const root = group(parent, x, y, z)
  root.scale.setScalar(size)
  const body = group(root)
  const head = group(body, 0, 2.03, 0)
  const ears = [],
    arms = []
  shadow(root, 0, 0.018, 0, 3.3, 1.85)
  const jacket = kiki ? storyMaterial({ color: coat }) : knit(coat)
  oval(body, jacket, 0, 0.78, 0, 0.694, 0.811, 0.558)
  if (!kiki) oval(body, cream, 0, 0.75, 0.337, 0.478, 0.618, 0.26)
  for (const s of [-1, 1]) {
    oval(body, fur, s * 0.36, 0.147, 0.143, 0.287, 0.169, 0.333)
    const arm = group(body, s * 0.57, 1.06, 0)
    arms.push(arm)
    if (kiki) {
      oval(arm, jacket, 0, -0.137, 0, 0.205, 0.303, 0.221)
      oval(arm, fur, 0, -0.454, 0, 0.16, 0.263, 0.164)
      if (s > 0) arm.scale.y = 1.27
    } else {
      oval(arm, jacket, 0, -0.237, 0, 0.201, 0.393, 0.221)
      pole(arm, brass, 0, -0.474, 0, 0.192, 0.057)
    }
    oval(arm, fur, 0, -0.632, 0, 0.18, 0.213, 0.18)
    if (kind !== 'duck') {
      oval(arm, fur, -s * 0.15, -0.618, 0.081, 0.09, 0.129, 0.091)
      for (let j = -1; j <= 1; j++)
        oval(arm, fur, j * 0.098, -0.758 + j * j * 0.021, 0.039, 0.078, 0.112, 0.113)
    }
    arm.rotation.z = s * 0.24
    arm.rotation.x = -0.53
  }
  let tail, beak, neckwear
  if (kind === 'duck') {
    oval(head, fur, 0, 0, 0, 0.973, 0.837, 0.796)
    for (const s of [-1, 1]) {
      oval(head, '#f08c49', s * 0.55, -0.16, 0.63, 0.12, 0.062, 0.04)
    }
    oval(head, '#ff7423', 0, -0.136, 0.85, 0.37, 0.084, 0.32)
    beak = oval(head, '#ef5d1d', 0, -0.225, 0.83, 0.34, 0.054, 0.29)
    oval(head, fur, 0, 0.8, 0, 0.13, 0.26, 0.139).rotation.z = -0.67
    if (size > 0.44) {
      oval(body, '#248683', 0, 1.34, 0, 0.752, 0.167, 0.592)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        oval(head, cream, -0.53 + 0.141 * Math.cos(a), 0.596 + 0.14 * Math.sin(a), 0.46, 0.097)
      }
      oval(head, '#c45c18', -0.53, 0.596, 0.536, 0.097)
    }
  } else {
    for (const s of [-1, 1]) ears.push(makeEar(head, kind, s, fur))
    if (kind === 'otter') {
      cap(head)
      const patch = box(arms[1], '#ba7544', 0.153, -0.212, 0.094, 0.083, 0.223, 0.168, 0.039)
      patch.rotation.y = -0.5
      for (const y of [-0.28, -0.22, -0.16]) box(arms[1], cream, 0.164, y, 0.184, 0.039, 0.012, 0.02)
      for (const s of [-1, 1]) {
        const lapel = box(body, '#21486b', s * 0.331, 0.881, 0.492, 0.254, 0.66, 0.118, 0.055)
        lapel.rotation.z = -s * 0.46
        for (const y of [0.86, 0.92]) pole(arms[s > 0 ? 1 : 0], brass, 0, y - 1.27, 0, 0.203, 0.024)
      }
    }
    if (kind === 'fox') {
      tail = group(body, 0.28, 0.31, -0.35)
      tuft(tail, fur, 0, 0, 0, 1.52, 0.78, -0.08, 0.433)
      tuft(tail, cream, 0.964, 0.487, -0.069, 0.38, 0.87, 0, 0.286)
    }
    if (kiki) {
      oval(body, fur, 0, 1.178, 0.404, 0.17, 0.194, 0.125)
      cord(body, '!#fffaf8', [
        [-0.197, 1.225, 0.439],
        [-0.142, 1.121, 0.508],
        [0, 1.071, 0.548],
        [0.142, 1.121, 0.508],
        [0.197, 1.225, 0.439],
      ], 0.028)
    }
    if (kind === 'dot') {
      const journal = group(arms[0], 0.05, -0.49, 0.21)
      box(journal, '#225967', 0, 0, 0, 0.44, 0.54, 0.12, 0.04)
      box(journal, brass, -0.14, 0, 0.064, 0.04, 0.54, 0.02)
      ring(journal, cream, 0.04, 0.07, 0.067, 0.091, 0.015)
    }
  }
  if (!kiki && kind !== 'duck') {
    const scarf = { dot: '#f8bc46', pip: '#69ccb8', otter: '#c53321', fox: '#cb1337' }[kind]
    neckwear = group(body)
    const wool = knit(scarf)
    const folds = group(neckwear)
    for (const y of [1.21, 1.29]) {
      const seam = ring(folds, scarf, 0, y, 0, y === 1.21 ? 0.686 : 0.72, 0.049)
      seam.scale.y = 0.91
      seam.rotation.set(Math.PI / 2, 0.08, 0)
    }
    for (let i = -2; i <= 2; i++) {
      pole(folds, scarf, 0.37 + i * 0.038, 0.64 + i * 0.011, 0.57, 0.016, 0.118).rotation.z = 0.31
    }
    batch(folds)
    oval(neckwear, wool, 0, 1.307, 0, 0.758, 0.197, 0.674)
    box(neckwear, wool, 0.27, 1, 0.563, 0.225, 0.7, 0.119, 0.05).rotation.z = 0.3
    oval(neckwear, wool, 0.182, 1.235, 0.625, 0.18, 0.17, 0.121)
    for (const s of [-1, 1]) {
      oval(body, brass, s * 0.407, 0.607, 0.44, 0.044)
      oval(body, brass, s * 0.36, 0.428, 0.44, 0.04)
    }
  }
  const { eyes, lids, mouth, irises, brows } = kind === 'duck' ? expression(head, kind) : face(head, kind)
  const phase = random() * 6
  return {
    root,
    arms,
    neckwear,
    head,
    animate(t, intensity, listening, wave, worried = false) {
      const talking = intensity > 0.07
      const b = Math.sin(t * 2.5 + phase)
      head.position.y = 2.03 + b * 0.021 + (listening ? 0.06 : 0)
      head.rotation.z = 0.04 * Math.sin(t * 1.6 + phase) + (listening ? 0.16 : 0)
      if (kiki) head.rotation.z += 0.072
      head.rotation.x = (worried ? 0.088 : -0.045) + 0.031 * b + intensity * 0.084
      head.rotation.y = 0.057 * Math.sin(t * 0.96 + phase) + (listening ? -0.127 : 0)
      body.scale.y = 1 + 0.012 * b
      ears.forEach(
        (e, i) => (e.rotation.z = (i === 0 ? 1 : -1) * (0.325 + 0.066 * b + (listening ? 0.36 : 0))),
      )
      const blink = T.MathUtils.smoothstep(Math.abs(Math.sin(phase + t * 0.88)), 0.006, 0.095)
      const glance = Math.tanh(5 * Math.sin(t * 1.72 + phase))
      const attention = listening ? 1.07 : worried ? 0.94 : 1
      eyes.forEach((e, i) => {
        e.visible = blink > 0.2
        lids[i].visible = !e.visible
        e.scale.y = 0.035 + blink * (attention - 0.035)
      })
      for (const [i, brow] of brows.entries()) {
        const s = i === 0 ? -1 : 1
        brow.position.y = (kiki ? 0.24 : 0.368) + 0.027 * b + 0.069 * intensity + (listening && i === 0 ? 0.082 : 0)
        brow.rotation.z = -s * (worried ? 0.43 : 0.128 + 0.09 * b)
        irises[i].position.x =
          -s * 0.017 + (listening ? 0.016 : 0.013 * glance - 0.018 * Math.sin(t * 0.96 + phase))
        irises[i].position.y = -0.019 + (worried ? -0.013 : 0.009 * b)
      }
      if (mouth) {
        mouth.scale.y = (worried ? 0.31 : 0.64) + intensity * 0.86
        mouth.scale.x = (worried ? 0.82 : 1) - intensity * (0.23 + 0.16 * Math.sin(t * 19))
        mouth.rotation.z = worried && !talking ? Math.PI : 0
        mouth.position.y = worried && !talking ? -0.445 : -0.354
      }
      if (tail) tail.rotation.z = 0.139 * Math.sin(t * 2.26)
      if (beak) beak.position.y = -0.225 - intensity * 0.157
      arms[1].rotation.z = wave ? 2.34 + Math.sin(t * 7) * 0.36 : 0.25 + 0.057 * b
      if (kiki && wave) arms[1].rotation.z = 2.03 + Math.sin(t * 6) * 0.19
    },
  }
}
