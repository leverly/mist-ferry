import * as T from 'three'

// Far edge of the sharp plane, in camera space. Keep the near plane sharp for
// hands, clues and the wheel. Wide navigation shots need a much longer lens range.
const focus = {
  welcome: 5,
  captain: 4.7,
  crew: 3,
  tickets: 3.7,
  bow: 4.8,
  bridge: 27,
  close: 22,
  mirror: 7.5,
  winch: 5,
  board: 6,
  sail: 19,
  ducks: 8,
  scarf: 5,
  island: 18,
  dock: 13,
  trail: 7,
  trunk: 6,
  around: 5,
  fox: 3.7,
  rescue: 14,
  arrival: 6,
  return: 10,
  festival: 23,
  reef: 5,
  shoal: 8,
  wreck: 12,
}

const vertexShader = `
  varying vec2 uv0;
  void main() {
    uv0 = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }`

// Gather light at quarter resolution. The wide glows are independent of the
// HTML overlay, so high contrast captions never bleed into the shot.
const highlights = `
  varying vec2 uv0;
  uniform sampler2D frame;
  uniform vec2 pixel;
  void main() {
    vec3 sum = vec3(0.);
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 2.4;
      vec2 offset = vec2(cos(angle), sin(angle)) * sqrt(float(i)) * 1.65;
      vec3 light = texture2D(frame, uv0 + offset * pixel).rgb;
      float peak = max(light.r, max(light.g, light.b));
      sum += min(light, vec3(2.)) * smoothstep(.72, 1.22, peak);
    }
    gl_FragColor = vec4(sum * .125, 1.);
  }`

const lens = `
  varying vec2 uv0;
  uniform sampler2D frame, depthMap, bright;
  uniform vec2 pixel, clip;
  uniform float focus;
  float depthAt(vec2 uv) {
    float z = texture2D(depthMap, uv).r;
    return clip.x * clip.y / (clip.y - z * (clip.y - clip.x));
  }

  // Sample opposing pairs. A slanted flat surface has equal and opposite
  // depth changes, while a crease or a point of contact traps light.
  float contact(float depth) {
    float shade = 0.;
    for (int i = 0; i < 5; i++) {
      float angle = float(i) * 1.88;
      vec2 d = vec2(cos(angle), sin(angle)) * pixel * (2. + float(i) * 2.4);
      vec2 delta = 1. - vec2(depthAt(uv0 + d), depthAt(uv0 - d)) / depth;
      vec2 falloff = 1. - smoothstep(vec2(.045), vec2(.24), abs(delta));
      shade += max(0., dot(clamp(delta * 70., -1., 1.), falloff) - .12);
    }
    return min(.52, shade * .106);
  }

  vec3 defocus(float depth, vec3 center) {
    float radius = smoothstep(focus, focus * 3.4, depth) * min(8., .007 / pixel.y);
    if (radius < .45) return center;
    vec3 sum = center;
    float weight = 1.;
    for (int i = 1; i <= 14; i++) {
      float angle = float(i) * 2.4;
      vec2 d = vec2(cos(angle), sin(angle)) * sqrt(float(i) / 14.);
      vec2 uv = uv0 + d * pixel * radius;
      vec3 sampleColor = texture2D(frame, uv).rgb;
      float w = smoothstep(focus * .85, focus * 1.25, depthAt(uv));
      w *= 1. + 1.7 * smoothstep(.72, 1.4, sampleColor.r);
      sum += sampleColor * w;
      weight += w;
    }
    return sum / weight;
  }

  void main() {
    float depth = depthAt(uv0);
    vec3 color = defocus(depth, texture2D(frame, uv0).rgb);
    if (depth < focus * 1.7) {
      float occlusion = contact(depth) * (1. - smoothstep(focus, focus * 1.7, depth));
      color *= 1. - vec3(1., .92, .75) * occlusion;
    }
    vec3 bloom = texture2D(bright, uv0).rgb * .3;
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 2.4;
      vec2 d = vec2(cos(angle), sin(angle)) * (5. + 2.3 * float(i));
      bloom += texture2D(bright, uv0 + pixel * d).rgb * .0875;
    }
    color += bloom * vec3(.24, .20, .16);
    // A gentle shoulder preserves detail on bright cheeks and lamp glass.
    vec3 excess = max(color - .68, 0.);
    color = min(color, .68) + .32 * (1. - exp(-excess / .32));
    color = max(vec3(0.), (color - .145) * 1.09 + .145);
    color += vec3(.003, .006, .017) * (1. - smoothstep(.0, .17, color.r));
    vec2 edge = uv0 - .5;
    color *= 1. - .42 * dot(edge, edge);
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }`

export function createLens(renderer) {
  renderer.info.autoReset = false
  const gl = renderer.getContext()
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const format = hdr ? { type: T.HalfFloatType } : { colorSpace: T.SRGBColorSpace }
  const samples = gl.getInternalformatParameter(
    gl.RENDERBUFFER,
    hdr ? gl.RGBA16F : gl.SRGB8_ALPHA8,
    gl.SAMPLES,
  )
  const frame = new T.WebGLRenderTarget(1, 1, {
    ...format,
    samples: matchMedia('(pointer: coarse)').matches ? 0 : Math.min(2, samples[0] || 0),
    depthTexture: new T.DepthTexture(1, 1),
  })
  const bright = new T.WebGLRenderTarget(1, 1, { ...format, depthBuffer: false })
  const uniforms = {
    frame: { value: frame.texture },
    depthMap: { value: frame.depthTexture },
    bright: { value: bright.texture },
    pixel: { value: new T.Vector2() },
    clip: { value: new T.Vector2() },
    focus: { value: 5 },
  }
  const size = new T.Vector2()
  const screen = new T.OrthographicCamera()
  const geometry = new T.PlaneGeometry(2, 2)
  function pass(fragmentShader) {
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    })
    const quad = new T.Mesh(geometry, material)
    quad.frustumCulled = false
    return quad
  }
  const prefilter = pass(highlights)
  const finish = pass(lens)
  return (scene, camera, shot) => {
    renderer.info.reset()
    renderer.getDrawingBufferSize(size)
    frame.setSize(size.x, size.y)
    bright.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4))
    uniforms.pixel.value.set(1 / size.x, 1 / size.y)
    uniforms.clip.value.set(camera.near, camera.far)
    uniforms.focus.value = focus[shot] ?? 24
    renderer.setRenderTarget(frame)
    renderer.render(scene, camera)
    renderer.setRenderTarget(bright)
    renderer.render(prefilter, screen)
    renderer.setRenderTarget(null)
    renderer.render(finish, screen)
  }
}
