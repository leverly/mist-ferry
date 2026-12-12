import * as T from 'three'

// Separate stream so changes to coat density never move the scenery or affect acting.
let state = 821
function noise() {
  state = (1664525 * state + 1013904223) >>> 0
  return state / 4294967296
}

function brushedCoat() {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 768
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#bebebe'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  // Sphere UVs put the muzzle at a quarter turn. Comb out from the bridge
  // of the nose and sweep down towards the cheeks and jaw.
  for (let i = 0; i < 134000; i++) {
    const x = noise() * canvas.width
    const y = noise() * canvas.height
    const across = Math.sin(((x - 384) * Math.PI) / 768)
    const angle = Math.atan2((y - 346) / 140, across * 2.4) + (noise() - 0.5) * 0.42
    const length = 4 + 13 * noise()
    const dx = length * Math.cos(angle)
    const dy = length * Math.sin(angle)
    ctx.strokeStyle = noise() > 0.53 ? 'rgba(255,255,255,.63)' : 'rgba(40,40,40,.29)'
    ctx.lineWidth = 0.5 + noise()
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + dx * 0.7, y + dy * 0.5 - 1, x + dx, y + dy)
    ctx.stroke()
  }
  return new T.CanvasTexture(canvas)
}

const fibers = brushedCoat()
export const coatMaterial = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.98,
  map: fibers,
  bumpMap: fibers,
  bumpScale: 0.0018,
})
coatMaterial.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    float grazing = 1. - saturate(dot(normalize(vViewPosition), normal));
    float fluff = texture2D(map, vMapUv).r;
    outgoingLight *= 1.32;
    outgoingLight += vec3(1., .51, .19) * pow(grazing, 2.7) * (.26 + fluff * .62);
    #include <opaque_fragment>
  `,
  )
}

// Tapered guard hairs break up the silhouette without transparent shells.
// Use the sculpt's own normals and painted colors at the strand roots.
export function whiskerCoat(head, geo) {
  const { position, normal, color } = geo.attributes
  const roots = [],
    shades = [],
    normals = []
  const p = new T.Vector3(),
    n = new T.Vector3(),
    tangent = new T.Vector3()
  const strand = new T.Vector3(),
    tint = new T.Color()
  const direction = new T.Vector3()
  for (let i = 0; i < 23000; i++) {
    const index = Math.floor(noise() * position.count)
    p.fromBufferAttribute(position, index)
    if ((p.z > 0.58 && Math.abs(p.x) < 0.59) || Math.abs(p.y) > 0.75) continue
    n.fromBufferAttribute(normal, index)
    tint.fromBufferAttribute(color, index).multiplyScalar(0.63 + noise() * 0.92)
    direction
      .set(p.x * 1.6, p.y - 0.32 + noise() * 0.25, -0.85)
      .projectOnPlane(n)
      .normalize()
    tangent.crossVectors(n, direction)
    p.addScaledVector(tangent, (noise() - 0.5) * 0.065)
    p.addScaledVector(direction, (noise() - 0.5) * 0.062)
    const length = 0.015 + noise() * 0.046
    const width = 0.0015 + noise() * 0.003
    for (const side of [-1, 1, 0]) {
      strand.copy(p).addScaledVector(tangent, side * width)
      if (side) strand.addScaledVector(n, -0.005)
      else strand.addScaledVector(direction, length).addScaledVector(n, length * 0.43)
      roots.push(strand.x, strand.y, strand.z)
      shades.push(tint.r, tint.g, tint.b)
      normals.push(n.x, n.y, n.z)
    }
  }
  const hair = new T.BufferGeometry()
  hair.setAttribute('position', new T.Float32BufferAttribute(roots, 3))
  hair.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  hair.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.95 })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      float edge = 1. - abs(dot(normalize(vViewPosition), normal));
      outgoingLight += vec3(1.,.46,.13) * pow(edge, 3.) * .57;
      #include <opaque_fragment>
    `,
      )
  }
  head.add(new T.Mesh(hair, mat))
}

export function irisMaterial(color) {
  const iris = new T.MeshStandardMaterial({ color, roughness: 0.31 })
  iris.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 iris;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\niris = position.xy;')
    shader.fragmentShader =
      'varying vec2 iris;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float a = atan(iris.y, iris.x);
      float grain = .15 * sin(61.*a) + .09 * sin(98.*a);
      float ring = 1. - smoothstep(.79, .97, length(iris));
      outgoingLight *= (.4 + ring * 1.4 + grain) * (1. - .78 * iris.y);
      outgoingLight += vec3(.05,.09,.15)*smoothstep(.3,.9,iris.y);
      #include <opaque_fragment>
    `,
      )
  }
  return iris
}

const yarn = new T.DataTexture(new Uint8Array(128 * 128), 128, 128, T.RedFormat)
for (let y = 0; y < 128; y++) {
  for (let x = 0; x < 128; x++) {
    const stitch = Math.sin((x * Math.PI) / 4)
    yarn.image.data[y * 128 + x] = 127 + 60 * stitch + 56 * Math.cos((y * Math.PI) / 4 + Math.abs(stitch) * 2)
  }
}
yarn.wrapS = yarn.wrapT = T.RepeatWrapping
yarn.repeat.set(14, 6)
yarn.generateMipmaps = true
yarn.minFilter = T.LinearMipMapLinearFilter
yarn.magFilter = T.LinearFilter
yarn.needsUpdate = true
export function knit(color) {
  return new T.MeshStandardMaterial({ color, bumpMap: yarn, bumpScale: 0.0014, roughness: 0.91 })
}

// Map grain along the long axis of each plank or trunk. The UVs stay
// attached to the wood as the ferry moves.
export function timber(color, bark = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#e6e6e6'
  ctx.fillRect(0, 0, 512, 1024)
  for (let i = 0; i < 1100; i++) {
    const x = noise() * 512
    const y = noise() * 1350 - 330
    ctx.strokeStyle = noise() < 0.48 ? 'rgba(255,247,218,.52)' : 'rgba(76,30,17,.21)'
    ctx.lineWidth = 0.4 + noise() ** 3 * (bark ? 18 : 7)
    ctx.beginPath()
    for (let j = 0; j < 32; j++) {
      const v = y + j * 12
      const bend = Math.sin(0.008 * v + x * 0.014) * 9 + Math.cos(v * 0.033 + x * 0.04) * 3
      ctx.lineTo(x + bend, v)
    }
    ctx.stroke()
  }
  const grain = new T.CanvasTexture(canvas)
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.set(bark ? 4 : 1, bark ? 1 : 3)
  grain.anisotropy = 4
  return new T.MeshStandardMaterial({
    map: grain,
    color,
    roughness: bark ? 0.95 : 0.56,
    bumpMap: grain,
    bumpScale: bark ? 0.037 : 0.006,
  })
}
