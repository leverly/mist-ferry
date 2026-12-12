import * as T from 'three'
import { cast } from './cast.js'
import { batch, group, oval, pole, random, cord, navy, brass, ring, glow } from './art.js'
import { irisMaterial } from './surfaces.js'

const { sin, cos, PI } = Math
const gold = new T.MeshStandardMaterial({ color: 0xff9622, roughness: 0.47 })

// Sculpt a rounded fan with an actual concave bite in Luna's silhouette.
function tailFin(parent, bitten) {
  const shape = new T.Shape()
  shape.moveTo(0, 0.095)
  shape.bezierCurveTo(0.24, 0.16, 0.65, 0.61, 0.68, 0.37)
  if (bitten) {
    shape.lineTo(0.67, 0.226)
    shape.bezierCurveTo(0.38, 0.228, 0.38, -0.228, 0.67, -0.226)
  }
  shape.lineTo(0.68, -0.37)
  shape.bezierCurveTo(0.65, -0.61, 0.24, -0.16, 0, -0.095)
  shape.closePath()
  const fin = new T.Mesh(
    new T.ExtrudeGeometry(shape, { depth: 0.045, bevelSize: 0.042, bevelThickness: 0.045, bevelSegments: 4 }),
    gold,
  )
  fin.position.z = -0.022
  parent.add(fin)
  for (let i = -2; i <= 2; i++) {
    const length = bitten && Math.abs(i) < 2 ? 0.36 : 0.6
    cord(
      parent,
      '#ffc139',
      [
        [0.02, i * 0.037, 0.065],
        [0.24, i * 0.071, 0.071],
        [length, i * length * 0.25, 0.069],
      ],
      0.009,
    )
  }
}

export function swimmingFish(scene, id) {
  const root = group(scene)
  const scales = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.14 })
  scales.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 scaleUV;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nscaleUV = uv;')
    shader.fragmentShader =
      'varying vec2 scaleUV;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=scaleUV*vec2(57.,21.);
      p.x+=.5*mod(floor(p.y),2.);
      vec2 tile=fract(p)-.5;
      float glint=1.-smoothstep(.025,.115,abs(length(tile)-.46));
      diffuseColor.rgb+=vec3(.085,.12,.13)*glint*max(0.,tile.y)*smoothstep(.32,.68,scaleUV.y);
    `,
      )
  }
  const body = new T.SphereGeometry(1, 56, 32)
  const pos = body.attributes.position
  const colors = []
  const color = new T.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i)
    const radius = 0.86 - 0.44 * x
    pos.setXYZ(i, x * 0.99 - 0.33, y * 0.651 * radius, pos.getZ(i) * 0.55 * radius)
    color.set('#fff7ce').lerp(new T.Color('#6be2f7'), T.MathUtils.smoothstep(y, -0.48, 0.22))
    color.lerp(new T.Color('#1463ad'), T.MathUtils.smoothstep(y, 0.1, 0.94))
    if (id === 'stripe' && x > -0.23 && sin(17 * x - y * 0.84) > 0.22) color.set('#2254a6')
    if (id === 'spot' && x > -0.26 && cos(x * 15) * cos(y * 9) > 0.43) color.set('#215293')
    color.multiplyScalar(0.975 + 0.025 * cos(69 * x + sin(y * 61)))
    colors.push(color.r, color.g, color.b)
  }
  body.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  body.computeVertexNormals()
  root.add(new T.Mesh(body, scales))
  const tail = group(root, 0.54, 0, 0)
  tailFin(tail, id === cast.luna.model)
  const eyes = [],
    fins = []
  for (const side of [-1, 1]) {
    const eye = group(root, -0.877, 0.117, 0.421 * side)
    eye.rotation.y = -side * 0.5
    oval(eye, navy, 0, 0, 0, 0.269, 0.304, 0.149)
    oval(eye, '#fffbf0', 0, 0, side * 0.03, 0.261, 0.287, 0.157)
    oval(eye, irisMaterial('#994020'), -0.026, -0.005, side * 0.115, 0.198, 0.228, 0.105)
    oval(eye, '#1b1430', -0.034, -0.004, side * 0.161, 0.153, 0.176, 0.088)
    oval(eye, '!#fffdf0', -0.097, 0.083, side * 0.238, 0.062)
    oval(eye, '!#ffffff', 0.036, -0.065, side * 0.246, 0.028)
    eyes.push(eye)
    oval(root, '#ff9984', -0.754, -0.171, side * 0.477, 0.12, 0.058, 0.032)
    const fin = group(root, -0.415, -0.079, 0.51 * side)
    oval(fin, gold, 0.17, -0.06, 0, 0.235, 0.122, 0.061).rotation.z = -0.33
    fins.push(fin)
  }
  for (let i = 0; i < 6; i++) {
    oval(root, gold, -0.385 + i * 0.102, 0.57 - i * 0.032, 0, 0.103, 0.193 - i * 0.01, 0.065).rotation.z =
      -0.62
  }
  const mouth = group(root, -1.265, -0.185, 0)
  mouth.rotation.z = 0.32
  oval(mouth, '#65233a', 0, 0, 0, 0.06, 0.093, 0.167)
  oval(mouth, '#ff8064', -0.04, -0.037, 0, 0.026, 0.042, 0.105)
  for (const side of [-1, 1]) {
    cord(
      root,
      '#692442',
      [
        [-1.283, -0.179, 0],
        [-1.237, -0.206, side * 0.201],
        [-1.17, -0.158, side * 0.311],
      ],
      0.017,
    )
  }
  return {
    root,
    animate(t, talk, angle, tilt) {
      root.rotation.set(0, angle + 0.076 * sin(t * 3.2), tilt + 0.04 * sin(t * 2))
      tail.rotation.y = 0.56 * sin(t * 7.5)
      mouth.scale.y = 0.54 + talk * 1.45
      for (const [i, fin] of fins.entries()) {
        fin.rotation.y = (i ? -1 : 1) * (0.57 + 0.33 * sin(t * 5.1))
        eyes[i].scale.y = 0.04 + 0.96 * T.MathUtils.smoothstep(Math.abs(sin(t * 0.87)), 0.005, 0.09)
      }
    },
  }
}

export function submersible(scene) {
  const root = group(scene)
  const shell = group(root)
  oval(shell, '#ffb318', 0, 0, 0, 1.46, 0.92, 0.94)
  for (const x of [-0.62, 0.42]) {
    ring(shell, navy, x, 0, 0.83, 0.38, 0.083)
    oval(shell, '#147793', x, 0, 0.83, 0.36, 0.36, 0.179)
    ring(shell, '#ffe598', x, 0, 0.912, 0.336, 0.034)
    oval(shell, '!#c0fffd', x - 0.097, 0.119, 1, 0.066)
  }
  pole(shell, brass, 0, 1, 0, 0.18, 0.69)
  pole(shell, navy, 0.23, 1.34, 0, 0.184, 0.69).rotation.z = PI / 2
  oval(shell, '#ffdd6d', 0.538, 1.34, 0, 0.107, 0.161, 0.161)
  pole(shell, navy, -1.48, 0, 0, 0.25, 0.5).rotation.z = PI / 2
  batch(shell)
  const propeller = group(root, -1.75, 0, 0)
  oval(propeller, brass, 0, 0, 0, 0.098, 0.68, 0.13)
  glow(root, 1.36, 0, 0.23, 1.8, '#fff08b')
  return { root, propeller }
}

// One low-poly, coloured fish mesh. Each instance gets its own depth,
// heading and tail phase, so the silver wall opens in perspective.
function minnow() {
  const vertices = [],
    colors = [],
    indices = []
  function vertex(x, y, z, color) {
    vertices.push(x, y, z)
    colors.push(...new T.Color(color).toArray())
  }
  const profile = [
    [-0.41, 0.024],
    [-0.27, 0.054],
    [-0.085, 0.121],
    [0.14, 0.151],
    [0.32, 0.107],
    [0.441, 0.014],
  ]
  const bands = ['#388ab7', '#5bafd2', '#cbeef5', '#fff6db', '#f8feff', '#fff6db', '#cbeef5', '#5bafd2']
  for (const [i, [x, r]] of profile.entries()) {
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4
      vertex(x, r * cos(a), 0.76 * r * sin(a), bands[j])
      if (i === 0) continue
      const p = i * 8 + j,
        q = i * 8 + ((j + 1) % 8)
      indices.push(p - 8, q - 8, p, p, q - 8, q)
    }
  }
  for (const side of [-1, 1]) {
    const base = vertices.length / 3
    vertex(-0.34, 0, 0, '#73c5ee')
    vertex(-0.62, 0.18 * side, 0, '#c7f4ff')
    vertex(-0.526, 0, 0.024 * side, '#64b2dd')
    vertex(-0.62, -0.18 * side, 0, '#c7f4ff')
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    const eye = vertices.length / 3
    vertex(0.295, 0.03, 0.106 * side, navy)
    for (let i = 0; i < 7; i++) {
      const a = (i * PI) / 3
      vertex(0.295 + 0.039 * cos(a), 0.03 + 0.039 * sin(a) * side, 0.102 * side, navy)
      if (i) indices.push(eye, eye + i, eye + i + 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
export function school(scene, coarse) {
  const count = coarse ? 860 : 1450
  const uniforms = {
    clock: { value: 0 },
    aim: { value: new T.Vector2() },
    aspect: { value: 1 },
    wall: { value: false },
    ribbon: { value: false },
  }
  const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.21, roughness: 0.31 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      `
      uniform float clock,aspect;
      uniform vec2 aim;
      uniform bool wall,ribbon;
    ` +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `
      vec3 transformed=position;
      float phase=clock*6.3+float(gl_InstanceID)*7.6;
      transformed.z+=.39*min(0.,position.x)*sin(phase);
      transformed.y+=.14*sin(phase*.51);
    `,
        )
        .replace(
          '#include <project_vertex>',
          `
      vec4 local=instanceMatrix*vec4(transformed,1.);
      vec4 origin=instanceMatrix[3];
      if(ribbon || wall){
        float width=wall?-origin.z*2.6:29.;
        float speed=(wall?.51:1.82)+.24*sin(float(gl_InstanceID));
        float x=mod(origin.x+speed*clock+width*.5,width)-width*.5;
        if(ribbon)local.y+=1.47*sin((x/width+.5)*7.);
        local.x+=x-origin.x;
        origin.x=x;
      }
      vec4 mvPosition=modelViewMatrix*local;
      if(wall){
        vec4 center=modelViewMatrix*origin;
        vec4 clip=projectionMatrix*center;
        vec2 delta=(clip.xy/clip.w-aim)*vec2(aspect,1.);
        float move=max(0.,.54-length(delta));
        mvPosition.xy+=normalize(delta+vec2(.0001))*move*(-center.z)*.43;
      }
      gl_Position=projectionMatrix*mvPosition;
    `,
        )
  }
  const mesh = new T.InstancedMesh(minnow(), material, count)
  mesh.frustumCulled = false
  scene.add(mesh)
  const dummy = new T.Object3D()
  const seeds = Array.from({ length: count }, () => [random(), random(), random(), random(), random()])
  let previous
  function arrange(mode) {
    mesh.count = mode === 'ribbon' ? Math.floor(count * 0.32) : mode === 'trail' ? 90 : count
    for (let i = 0; i < mesh.count; i++) {
      const [u, v, w, q, k] = seeds[i]
      let size = 0.25 + q * 0.17
      let yaw = (k - 0.5) * 0.43,
        pitch = 0
      if (mode === 'wall') {
        const d = 3.1 + 5 * w
        dummy.position.set((u - 0.5) * d * 2.6, (v - 0.5) * d * 1.22, -d)
        size = 0.44 + q * 0.31
        pitch = 0.23 * sin(u * 8 + v * 4)
      } else if (mode === 'mouth') {
        const a = u * PI * 2,
          r = 1.6 + v * 3.8
        dummy.position.set(cos(a) * r * 1.39, sin(a) * r, -w * 5)
        pitch = a + PI / 2
        yaw = 0.47
        size = 0.52 + q * 0.28
      } else if (mode === 'giant') {
        // The tail and body meet at the narrow end of the school.
        const tail = u < 0.17
        const x = tail ? u / 0.17 : (u - 0.17) / 0.83
        const height = tail ? 1.65 * (1 - x) + 0.29 : 2 * Math.sqrt(1 - (2 * x - 1) ** 2) * (0.44 + 0.81 * x)
        dummy.position.set(tail ? -5 + 2 * x : -3 + 8 * x, (v * 2 - 1) * height, (w - 0.5) * 0.89)
        size = 0.237 + 0.14 * q
      } else if (mode === 'trail') {
        const sign = i % 2 ? 1 : -1
        dummy.position.set(sign * (1.3 + u * 1.56), -0.9 + v * 1.64, -1.7 - 5 * w)
        yaw = 1.35 + sign * 0.25
        size = 0.22 + 0.14 * q
      } else {
        dummy.position.set((u - 0.5) * 29, v * 1.6, -8 - w * 4.9)
        pitch = 0.33 * cos(7 * u)
      }
      dummy.rotation.set(0, yaw, pitch)
      dummy.scale.setScalar(size)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  return (s, mode, aspect) => {
    mesh.visible = !!mode
    if (!mode) return
    if (previous !== mode) arrange(mode)
    previous = mode
    uniforms.clock.value = s.clock
    uniforms.aim.value.set(s.x * 2 - 1, 1 - s.y * 2)
    uniforms.aspect.value = aspect
    uniforms.wall.value = mode === 'wall'
    uniforms.ribbon.value = mode === 'ribbon'
    mesh.position.set(0, 0, 0)
    mesh.rotation.set(0, 0, 0)
    mesh.scale.setScalar(1)
    if (mode === 'ribbon') {
      mesh.position.x = 3 * sin(0.44 * s.clock)
      mesh.position.y = 0.56 * cos(0.51 * s.clock)
      mesh.rotation.y = 0.16 * sin(s.clock * 0.3)
    } else if (mode === 'mouth') {
      mesh.position.z = -12 + 16 * T.MathUtils.smoothstep(s.elapsed, 0, 3.8)
      mesh.rotation.z = s.elapsed * 0.42
    } else if (mode === 'giant') {
      mesh.position.set(0, 0.52, -10)
      mesh.scale.setScalar(aspect * 0.92)
    } else if (mode === 'trail') {
      mesh.position.set(s.ride.x * 0.86, 0, -s.ride.distance)
      mesh.rotation.y = -s.steering * 0.22
    } else mesh.position.x = 0.34 * sin(s.clock)
  }
}
