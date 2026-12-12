import * as T from 'three'

// Separate stream so changes to coat density never move the scenery or affect acting.
let state = 821
function noise() {
  state = (1664525 * state + 1013904223) >>> 0
  return state / 4294967296
}

// Keep the cast's local colors readable in both sunset and underwater light.
export function storyMaterial(options) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.94, ...options })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float facing = saturate(dot(normalize(vViewPosition), normal));
      vec3 fill = diffuseColor.rgb * (.67 + .33 * facing);
      outgoingLight = .64 * fill + .36 * outgoingLight;
      #include <opaque_fragment>
      `,
    )
  }
  return mat
}

export const coatMaterial = storyMaterial({ vertexColors: true })
export const ink = storyMaterial({ color: '#343951' })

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
