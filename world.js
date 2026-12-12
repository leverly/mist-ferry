import { waterSurface } from './river.js'
import { timber } from './surfaces.js'
import * as T from 'three'
import { createLens } from './cinema.js'
import { castScale } from './cast.js'
import {
  group,
  oval,
  box,
  pole,
  ring,
  cord,
  brass,
  navy,
  red,
  animal,
  glow,
  glowMap,
  lantern,
  batch,
  random,
  shadow,
} from './art.js'

export const wood = '#955039',
  lightWood = '#c07747',
  darkWood = '#552e30'
export function wheel(parent, x, y, z, r) {
  const w = group(parent, x, y, z)
  w.scale.setScalar(r)
  for (let i = 0; i < 8; i++) {
    const axis = group(w)
    axis.rotation.z = (i * Math.PI) / 4
    pole(axis, wood, 0, 0.614, 0, 0.048, 1.22)
    pole(axis, brass, 0, 1.098, 0, 0.07, 0.093)
    oval(axis, lightWood, 0, 1.24, 0, 0.077, 0.16, 0.077)
    oval(axis, brass, 0, 1, 0.102, 0.045)
  }
  ring(w, wood, 0, 0, 0, 1, 0.111)
  ring(w, brass, 0, 0, 0.096, 0.96, 0.018)
  oval(w, wood, 0, 0, 0, 0.29, 0.29, 0.153)
  oval(w, brass, 0, 0, 0.08, 0.186, 0.186, 0.103)
  batch(w)
  return w
}

function stamp(ticket, symbol, upright = false) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.translate(64, 64)
  ctx.fillStyle = '#bc522b'
  ctx.beginPath()
  if (symbol === 'moon') {
    ctx.arc(0, 0, 54, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(21, -16, 47, 0, Math.PI * 2)
  } else {
    const points = symbol === 'star' ? 10 : 24
    for (let j = 0; j < points; j++) {
      const angle = (j * 2 * Math.PI) / points
      const radius = j % 2 === 0 ? 62 : symbol === 'star' ? 27 : 41
      ctx.lineTo(Math.sin(angle) * radius, -Math.cos(angle) * radius)
    }
  }
  ctx.fill()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const ink = new T.Mesh(new T.PlaneGeometry(0.34, 0.34), new T.MeshBasicMaterial({ map, transparent: true }))
  if (upright) ink.position.z = 0.025
  else {
    ink.position.y = 0.018
    ink.rotation.x = -Math.PI / 2
  }
  ticket.add(ink)
}
function boat(scene) {
  const hull = group(scene, 0, 0.48, 0)
  const cabin = group(hull)
  box(cabin, darkWood, 0, -0.445, 2, 6.1, 0.74, 9, 0.29)
  const planks = [timber('#ce8051'), timber('#ad623e'), timber('#bb7347')]
  for (let i = -7; i <= 7; i++) {
    box(hull, planks[(7 + i) % 3], i * 0.407, -0.067, 2, 0.401, 0.135, 9, 0.016)
    for (const z of [-2.34, -0.74, 1.12, 3.18, 5.29]) {
      for (const side of [-1, 1])
        pole(cabin, darkWood, i * 0.407 + side * 0.117, 0.002, z, 0.014, 0.006, 0.014, 7)
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const z = -2 + j * 2
      pole(cabin, wood, 3 * s, 0.59, z, 0.116, 1.24)
      pole(cabin, brass, 3 * s, 1.08, z, 0.133, 0.084)
      oval(cabin, brass, 3 * s, 1.23, z, 0.131, 0.072, 0.131)
      if (j)
        cord(
          cabin,
          '#ffbc74',
          [
            [3 * s, 1, z - 2],
            [3 * s, 0.74, z - 1],
            [3 * s, 1, z],
          ],
          0.036,
        )
    }
    box(cabin, wood, 3 * s, 0.44, 2, 0.118, 0.237, 8)
  }
  box(cabin, lightWood, 0, 0.77, -2, 6, 0.174, 0.216, 0.045)
  for (let j = -2; j < 3; j++) box(cabin, wood, j, 0.387, -2, 0.09, 0.775, 0.12)
  pole(cabin, wood, 2.78, 2.36, 0.87, 0.138, 4.72, 0.096)
  for (const y of [1.65, 1.72, 3.52, 3.59, 3.66]) pole(cabin, brass, 2.78, y, 0.87, 0.151, 0.052)
  cord(
    cabin,
    darkWood,
    [
      [-4, 5, 0],
      [0.5, 3.85, 0.5],
      [2.78, 4.08, 0.87],
      [4, 4.68, 1],
    ],
    0.022,
  )
  for (let i = -6; i <= 5; i++) {
    const x = i * 0.53
    oval(cabin, '!#fff8aa', x, 3.78 + 0.052 * (x - 0.5) ** 2, 0.61 + x * 0.078, 0.049, 0.09, 0.049)
    glow(hull, x, 3.78 + 0.052 * (x - 0.5) ** 2, 0.61 + x * 0.078, 0.79)
  }
  box(cabin, darkWood, 1.13, 0.37, 2.14, 0.25, 0.74, 0.29, 0.05)
  batch(cabin)
  const lamp = lantern(hull, 2.48, 1.9, 1.15, 1.11)
  lantern(hull, -2.87, 1.72, -2)
  const helm = wheel(hull, 1.13, 0.74, 2.35, 0.46)
  const winch = wheel(hull, -0.78, 1.187, 1.06, 0.32)
  winch.rotation.y = 0.58
  winch.visible = false
  const captain = animal(hull, 'finn', 1.13, 0, 1.53, castScale.finn)
  captain.root.rotation.y = -0.205
  captain.arms[0].rotation.x = -1.6
  const key = new T.PointLight('#ffb044', 6, 5)
  key.position.set(2.46, 2, 2.06)
  hull.add(key)
  const table = group(hull, -1.41, 0, 1.05)
  box(table, wood, 0, 0.46, 0, 0.19, 0.92, 0.22)
  box(table, lightWood, 0, 0.91, 0, 2.1, 0.13, 1.27, 0.065)
  box(table, '#e5be7c', 0, 0.985, 0, 1.86, 0.025, 1.111)
  const tickets = []
  for (let i = 0; i < 3; i++) {
    const ticket = group(table, (i - 1) * 0.56, 1.017, 0.03)
    ticket.rotation.y = (i - 1) * 0.19
    box(ticket, '#ffedb0', 0, 0, 0, 0.465, 0.032, 0.717, 0.015)
    for (const s of [-1, 1]) box(ticket, red, 0, 0.023, s * 0.281, 0.454, 0.012, 0.025)
    stamp(ticket, ['moon', 'star', 'sun'][i])
    tickets.push(ticket)
  }
  const scope = group(hull, -1.5, 1.33, -1.87)
  for (let j = 0; j < 3; j++) {
    const tube = group(scope, (j - 1) * 0.244, 0, 0)
    tube.rotation.z = -Math.PI / 2
    pole(tube, j === 1 ? navy : brass, 0, 0, 0, 0.087 + j * 0.03, 0.28)
    pole(tube, brass, 0, 0.126, 0, 0.112 + j * 0.03, 0.055)
  }
  pole(hull, brass, -1.5, 1, -1.87, 0.048, 0.63)
  return { hull, captain, lamp, helm, tickets, scope, winch }
}

function atmosphere(scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(172, 48, 36),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}`,
      fragmentShader: `varying vec3 ray;
    float hash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.19);
      return fract((q.x+q.y)*q.z);
    }
    float cloud(vec2 p){
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    void main(){
      vec3 p=normalize(ray);
      float h=max(0.,p.y);
      vec3 sky=mix(vec3(1.,.54,.29),vec3(.62,.42,.62),smoothstep(-.04,.26,h));
      sky=mix(sky,vec3(.13,.24,.48),smoothstep(.14,.55,h));
      sky=mix(sky,vec3(.05,.1,.24),smoothstep(.48,.95,h));
      vec2 q=p.xz/(h+.04)*1.25;
      float clouds=cloud(q)*.54+cloud(q*2.7)*.28+cloud(q*5.)*.13+cloud(q*13.)*.05;
      sky=mix(sky,vec3(1.,.63,.45),smoothstep(.44,.72,clouds)*smoothstep(.05,.24,h)*.74);
      float m=length(p-normalize(vec3(-.39,.284,-1.)));
      sky+=vec3(1.,.53,.19)*(.08/(m+.03)+1.6*(1.-smoothstep(.069,.071,m)));
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  scene.add(sky)
  const sea = waterSurface(scene, new T.PlaneGeometry(250, 230))
  sea.position.z = -55
  const pts = [],
    colors = []
  for (let i = 0; i < 2200; i++) {
    pts.push((random() - 0.5) * 48, 0.28 + random() ** 2 * 18, 12 - random() * 152)
    colors.push(1, 0.57 + random() * 0.42, 0.12)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const flies = new T.Points(
    geo,
    new T.PointsMaterial({
      map: glowMap,
      size: 0.21,
      vertexColors: true,
      fog: false,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  scene.add(flies)
  return (t, camera, part, mirror) => {
    sky.position.copy(camera.position)
    sea.material.uniforms.time.value = t
    sea.material.uniforms.mirror.value = mirror
    sea.material.uniforms.reach.value = part === 2 ? 1 : 0
    flies.position.set(0.31 * Math.cos(t * 0.7), 0.17 * Math.sin(t), 0)
  }
}

export function pine(parent, x, y, z, s) {
  const tree = group(parent, x, y, z)
  tree.scale.setScalar(s)
  tree.rotation.z = 0.13 * Math.sin(z * 1.43 + x)
  pole(tree, darkWood, 0, 0.75, 0, 0.108, 1.65, 0.052, 7)
  if (Math.sin(x * 3.8 + z) > 0.31) {
    const autumn = Math.cos(z * 1.39) > 0.25
    const leaves = autumn ? ['#a9382a', '#de5828', '#f89432'] : ['#124658', '#147165', '#59a564']
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4
      const r = 0.61 - j * 0.074
      oval(
        tree,
        leaves[Math.floor(j / 3)],
        Math.cos(a) * r,
        1.15 + 0.17 * j,
        Math.sin(a) * r,
        0.53,
        0.58,
        0.57,
        true,
      )
    }
    return
  }
  // Scalloped, swept branch tips keep the skyline irregular at a distance.
  for (let i = 0; i < 5; i++) {
    const radius = 1 - i * 0.15
    const bough = pole(
      tree,
      ['#10384a', '#124553', '#19575a', '#237066', '#469572'][i],
      0,
      1.02 + 0.423 * i,
      0,
      radius,
      1.15 - 0.075 * i,
      0.023,
      18,
    )
    const p = bough.geometry.attributes.position
    for (let k = 0; k < p.count; k++) {
      if (p.getY(k) > 0) continue
      const a = Math.atan2(p.getX(k), p.getZ(k))
      const tip = Math.cos(9 * a) * 0.106 + Math.sin(4 * a + i) * 0.073
      p.setXYZ(k, p.getX(k) * (1 + tip), p.getY(k) - tip, p.getZ(k) * (1 + tip))
    }
    bough.rotation.y = i * 1.16
    bough.geometry.computeVertexNormals()
  }
}

export function house(parent, x, y, z, s) {
  const cottage = group(parent, x, y, z)
  cottage.scale.setScalar(s)
  cottage.rotation.y = random() * 1.5 - 0.75
  const variant = Math.floor(Math.abs(13 * x + 17 * z)) % 4
  const roof = ['#993037', '#355069', '#ae4929', '#276066'][variant]
  const plaster = ['#f9bf78', '#e3a05f', '#fff1b1', '#d77750'][variant]
  const height = [1.65, 2.33, 1.5, 1.94][variant]
  pole(cottage, plaster, 0, height / 2, 0, 1.19, height, 1.13, 8)
  pole(cottage, darkWood, 0, 0.09, 0, 1.28, 0.27, 1.23, 8)
  pole(cottage, wood, 0, height - 0.16, 0, 1.21, 0.15, 1.21, 8)
  for (let i = 0; i < 4; i++) {
    const radius = [1.61, 1.18, 0.85, 0.55][i]
    const top = [1.09, 0.76, 0.45, 0.11][i]
    const base = height + i * 0.424
    pole(cottage, darkWood, 0, base - 0.035, 0, radius, 0.085, radius, 12)
    pole(cottage, roof, 0, base + 0.235, 0, radius, 0.47, top, 12)
  }
  pole(cottage, brass, 0, height + 1.76, 0, 0.13, 0.32, 0.032, 8)
  box(cottage, '#913d33', 0.72, height + 0.89, -0.41, 0.266, 1.36, 0.32)
  box(cottage, darkWood, 0.72, height + 1.55, -0.41, 0.37, 0.136, 0.43)
  for (let j = 0; j < 8; j++) {
    const side = group(cottage)
    side.rotation.y = ((j + 0.5) * Math.PI) / 4
    box(side, wood, -0.433, height / 2, 1.052, 0.091, height, 0.093)
    const cy = height * 0.53
    if (j % 4 === 0) {
      box(side, darkWood, 0, 0.66, 1.088, 0.62, 1.21, 0.12)
      box(side, roof, 0, 0.65, 1.16, 0.5, 1.09, 0.052)
      box(side, '!#ffd989', 0, 0.92, 1.2, 0.23, 0.23, 0.03).rotation.z = Math.PI / 4
      continue
    }
    box(side, darkWood, 0, cy, 1.079, 0.59, 0.83, 0.095)
    box(side, j % 3 ? '!#ffdf80' : '!#ffad4f', 0, cy, 1.13, 0.46, 0.69, 0.051)
    box(side, wood, 0, cy, 1.17, 0.038, 0.69, 0.02)
    box(side, wood, 0, cy + 0.103, 1.17, 0.48, 0.052, 0.02)
    box(side, darkWood, 0, cy - 0.438, 1.14, 0.736, 0.09, 0.25)
    if (height > 1.8 && j % 2) {
      box(side, roof, 0, cy + 0.52, 1.23, 0.87, 0.092, 0.43).rotation.x = 0.42
    }
  }
}
function river(scene) {
  for (const s of [-1, 1])
    for (let j = 0; j < 7; j++) {
      const bank = group(scene, 0, 0, 7 - 23 * j)
      for (let i = 0; i < 8; i++) {
        const z = -i * 3
        const edge = 11.8 + random() * 2.8 + 1.35 * Math.sin((z - j * 23) * 0.26 + s * 2)
        oval(bank, '#37626f', s * (32 + random() * 16), 0, z, 14, 6 + random() * 18, 14, true)
        oval(bank, '#2f7a6a', s * (edge + 4), -0.47, z, 7, 1.8, 5, true)
        pine(bank, s * (edge + random() * 5), 1, z, 0.86 + random() * 2.72)
        if ((i + s) % 5 === 0) house(bank, s * (edge - 0.55), 1, z, 0.89 + random() * 0.46)
        for (let k = 0; k < 3; k++) {
          const r = 0.71 + random() * 0.79
          oval(
            bank,
            ['#204851', '#236758', '#699447'][k],
            s * (edge - 1.22 - k * 0.36),
            0.54,
            z + random() * 2.2,
            r,
            r * 0.87,
            r,
            true,
          )
        }
        for (let k = 0; k < 5; k++) {
          oval(
            bank,
            '#4a6b7d',
            s * (edge - 2 - random() * 1.6),
            0,
            z + random(),
            1.14,
            0.24 + random(),
            0.9,
            true,
          )
          const reed = group(bank, s * (edge - 4 - random()), 0, z + random() * 3)
          reed.rotation.set(random() * 0.37, random() * 6.28, random() * 0.49 - 0.245)
          reed.scale.setScalar(0.48 + random() * 0.83)
          pole(reed, '#77a644', 0, 0.61, 0, 0.04, 1.53, 0.016, 5)
          for (const side of [-1, 1]) {
            pole(
              reed,
              side > 0 ? '#448544' : '#aac24e',
              0.17 * side,
              0.46,
              0,
              0.077,
              1.22,
              0.006,
              4,
            ).rotation.z = -0.36 * side
          }
          pole(reed, wood, 0, 1.39, 0, 0.054, 0.35, 0.05, 6)
        }
      }
      batch(bank)
    }
}

function bridge(scene) {
  const arch = group(scene, 0, 0, -23)
  for (let i = -15; i <= 15; i++) {
    const x = i * 0.68
    const y = 4.22 - x * x * 0.025
    const section = group(arch, x, y, 0)
    section.rotation.z = -x * 0.05
    box(section, wood, 0, 0, 0, 0.69, 0.32, 2.55)
    for (const s of [-1, 1]) {
      box(section, red, 0, 0.719, s * 1.19, 0.73, 0.127, 0.13)
      box(section, darkWood, 0, -0.28, s * 1.19, 0.71, 0.42, 0.21)
      if (i % 2 === 0) pole(section, red, 0, 0.421, s * 1.19, 0.079, 0.856)
    }
    if (i % 4 === 0) {
      pole(section, brass, 0, 1, 1.19, 0.09, 0.4)
      oval(section, '!#ffe888', 0, 1.32, 1.19, 0.202, 0.281, 0.202, true)
      glow(scene, x, y + 1.32, -21.6, 2.55)
    }
  }
  for (const x of [-8, -5, 5, 8]) {
    for (const s of [-1, 1]) pole(arch, darkWood, x, 1.4, s * 0.99, 0.287, 3.5)
    box(arch, wood, x, 2.45, 0, 0.24, 0.26, 2.1)
  }
  batch(arch)
}

function island(scene) {
  const land = group(scene, 0, 0, -82)
  oval(land, '#4f8267', 0, -0.96, 0, 10, 1.73, 9, true)
  const tree = group(land, 0, 0.55, 0)
  const trunk = pole(scene, timber('#914c36', true), 0, 2.55, -82, 0.95, 4.9, 0.59, 48)
  trunk.receiveShadow = true
  for (let j = 0; j < 8; j++) {
    const root = group(tree)
    root.rotation.y = (j * Math.PI) / 4
    cord(
      root,
      wood,
      [
        [0.62, 1.02, 0],
        [0.9, 0.43, 0],
        [1.4, 0.105, 0.23],
        [1.88, -0.09, 0.15],
      ],
      0.149,
    )
  }
  for (let i = 0; i < 9; i++) {
    const branch = group(tree)
    branch.rotation.y = i * 2.4
    const reach = 1.7 + random() * 1.5
    cord(
      branch,
      wood,
      [
        [0, 1.1, 0],
        [reach * 0.74, 2.26, 0],
        [reach, 4, 0],
      ],
      0.22,
    )
    oval(branch, i % 2 ? '#de6027' : '#ec8733', reach, 4.43 + random(), 0, 2.22, 1.84, 1.88, true)
    pole(branch, wood, reach, 3.23, 0, 0.018, 1.76)
    oval(branch, '!#fff585', reach, 2.36, 0, 0.17, 0.23, 0.17, true)
    for (const y of [2.15, 2.57]) pole(branch, wood, reach, y, 0, 0.109, 0.057)
    pole(branch, red, reach, 2.04, 0, 0.034, 0.19, 0.013)
  }
  oval(tree, '#ffb82f', 0, 6, 0, 2.58, 2.56, 2.63, true)
  for (let i = 0; i < 16; i++) {
    box(land, lightWood, 0, 0.6, 11 - i * 0.415, 2.13, 0.19, 0.404)
    if (i % 4 === 0) for (const s of [-1, 1]) pole(land, wood, 1.06 * s, 0.52, 11 - i * 0.415, 0.118, 1.78)
  }
  for (let i = 0; i < 26; i++) {
    const x = (random() - 0.5) * 16
    if (Math.abs(x) < 4.7) continue
    oval(land, '#608143', x, 0.43, random() * 8 - 4, 1.26, 0.56 + random(), 1.31, true)
  }
  for (let j = 0; j < 13; j++) {
    const z = 6 - j * 0.68
    const pad = group(land, Math.sin(j * 0.234) * 2.8 + 0.2 * (j % 2), 0.806 - z * z * 0.011, z)
    oval(pad, darkWood, 0, 0, 0, 0.106, 0.023, 0.094, true)
    for (let k = -1; k <= 1; k++) oval(pad, darkWood, k * 0.078, 0, -0.109, 0.031, 0.021, 0.052, true)
  }
  for (let j = 0; j < 420; j++) {
    const angle = j * 2.4,
      r = 1.15 + random() * 6.45
    const x = Math.cos(angle) * r,
      z = Math.sin(angle) * r
    if (x > -0.8 && x < 3.48 && z > -2.4) continue
    const tuft = group(land, x, 0.68 - 0.011 * r * r, z)
    for (let k = -1; k <= 1; k++) {
      pole(
        tuft,
        k ? '#8da547' : '#68953c',
        k * 0.074,
        0.121,
        0,
        0.069,
        0.23 + random() * 0.29,
        0.006,
        5,
      ).rotation.z = -k * 0.49
    }
    if (j % 3 === 0) {
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 0.4
        oval(
          tuft,
          j % 2 ? '#ffaf4e' : '#fff5cb',
          0.065 * Math.sin(a),
          0.322 + 0.064 * Math.cos(a),
          0,
          0.053,
          0.052,
          0.037,
          true,
        )
      }
      oval(tuft, '#ffa124', 0, 0.32, 0.024, 0.051, 0.049, 0.037, true)
    }
  }
  for (let i = 0; i < 38; i++) {
    const a = i * 2.4
    const r = 1.58 + random() * 2.33
    const x = r * Math.sin(a),
      z = r * Math.cos(a)
    if (x > -0.85 && z > -2.54) continue
    const flower = group(land, x, 0.78 - 0.012 * r * r, z)
    flower.rotation.set(0.4 + random(), random() * 6, 0.27)
    for (let j = 0; j < 5; j++) {
      const petal = group(flower)
      petal.rotation.y = j * Math.PI * 0.4
      oval(petal, i % 2 ? '#ffcf6a' : '#fff1c8', 0.055, 0.04, 0, 0.069, 0.032, 0.044, true)
    }
    oval(flower, '#ff9028', 0, 0.056, 0, 0.045, 0.035, 0.045, true)
  }
  batch(land)
  land.children.forEach((o) => {
    o.receiveShadow = true
  })
  lantern(scene, -1.06, 1.77, -71)
  lantern(scene, 1.06, 1.77, -71)
}

export function makeWorld(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const render = createLens(renderer)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(49, 1, 0.08, 67)
  scene.fog = new T.FogExp2('#ddb9c0', 0.032)
  scene.add(new T.HemisphereLight('#ffefe8', '#b2b6e8', 1.6))
  const sun = new T.DirectionalLight('#ffe1b2', 2.85)
  const sunOffset = new T.Vector3(-8, 11, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 33 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.012
  scene.add(sun, sun.target)
  const rim = new T.DirectionalLight('#ffb365', 4.1)
  rim.position.set(-3, 2, -5)
  scene.add(rim)
  const sky = atmosphere(scene)
  river(scene)
  bridge(scene)
  island(scene)
  const ferry = boat(scene)
  const raft = group(scene, -2, 0.07, -20)
  box(raft, wood, 0, 0.122, 0, 3.25, 0.3, 1.58, 0.116)
  box(raft, lightWood, 0, 0.26, 0, 3.3, 0.088, 1.61)
  const rabbits = [animal(scene, 'dot', 0, 0, 0, castScale.dot), animal(scene, 'pip', 0, 0, 0, castScale.pip)]
  const caseLid = group(raft, 0.68, 0.74, -0.37)
  const wetTicket = group(rabbits[1].arms[0], 0.085, -0.83, -0.16)
  box(wetTicket, '#e2ca8e', 0, 0, 0, 0.78, 0.44, 0.04, 0.018)
  stamp(wetTicket, 'star', true)
  wetTicket.children[1].material.opacity = 0.23
  for (const x of [-0.24, -0.11, 0.17]) {
    oval(wetTicket, '#acb2a1', x, 0.08 * Math.sin(13 * x), 0.024, 0.096, 0.119, 0.007)
  }
  wetTicket.rotation.set(2.36, -0.29, 0.08)
  wetTicket.visible = false
  box(raft, '#76432b', 0.68, 0.53, 0, 1.25, 0.47, 0.78, 0.08)
  box(caseLid, lightWood, 0, 0.07, 0.37, 1.26, 0.16, 0.79, 0.072)
  for (const x of [0.26, 1.1]) box(raft, brass, x, 0.53, 0.4, 0.071, 0.463, 0.035)
  lantern(raft, -1.34, 0.61, 0.31, 0.73)
  const ducks = [0, 1, 2].map((i) => animal(scene, 'duck', 0, -0.19, -40, 0.36 + i * 0.046))
  const fox = animal(scene, 'ember', -0.26, 0.73, -83.7, castScale.ember)
  const gift = lantern(scene, 0.64, 1.19, -83.48, 0.81)
  const beacon = new T.PointLight('#ffde72', 0, 7)
  scene.add(beacon)
  const flare = glow(scene, 0, 0, 0, 5, '#ffcf55')
  const ticket = group(ferry.hull, -0.78, 0.86, 2.91)
  box(ticket, '#fff4bd', 0, 0, 0, 0.81, 0.42, 0.04, 0.02)
  for (const x of [-0.324, 0.324]) box(ticket, red, x, 0, 0.03, 0.041, 0.42, 0.02)
  ticket.rotation.z = -0.16
  stamp(ticket, 'sun', true)
  const player = animal(ferry.hull, 'player', 0, 0, 2.24, castScale.player)
  const tiller = wheel(camera, 0, -0.57, -1.17, 0.36)
  scene.add(camera)
  const scarf = group(scene, 0, 0.21, -66)
  box(scarf, red, 0, 0, 0, 1.73, 0.129, 0.48, 0.064).rotation.y = 0.49
  box(scarf, red, 0.49, 0.099, -0.25, 0.46, 0.127, 1.13, 0.057).rotation.y = 0.21
  for (let i = -2; i <= 2; i++) {
    cord(
      scarf,
      red,
      [
        [-0.7, 0.01, 0.39 + i * 0.08],
        [-0.85, 0.01, 0.47 + i * 0.08],
        [-1, 0.01, 0.51 + i * 0.08],
      ],
      0.024,
    )
  }
  const village = group(scene, 0, 0, -117)
  for (let i = -4; i <= 4; i++) {
    const height = 1.2 + random() * 4
    oval(village, '#234655', i * 3, 0, 0, 4, height, 4, true)
    for (let j = 0; j < 5; j++) {
      oval(
        village,
        ['#1b464a', '#287354', '#749a53'][j % 3],
        i * 3 + j * 0.42,
        height * 0.27,
        2.85 + 0.23 * j,
        1.68,
        1.23 + 0.22 * Math.sin(i + j),
        1.37,
        true,
      )
    }
    house(village, 3 * i + 1.1, height + 1.2, -6, 1.61)
    for (let k = 0; k < 4; k++) {
      const x = i * 3 + k * 0.75
      const y = 1.8 + 0.37 * Math.cos(x)
      oval(village, '!#ffce58', x, y, 5, 0.054, 0.084, 0.054, true)
      glow(scene, x, y, -111.9, 1.19)
    }
    house(village, i * 3, height - 0.25, 0, 1.29)
    pine(village, i * 3 + 0.83, height - 0.42, -3, 2.25)
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 3
    pole(village, darkWood, x, 0.8, 5, 0.095, 2.16)
    box(village, wood, x, 0.64, 4.92, 3.05, 0.19, 1.4)
    if (i < 4)
      cord(
        village,
        wood,
        [
          [x, 1.8 + 0.37 * Math.cos(x), 5],
          [x + 1.5, 1.8 + 0.37 * Math.cos(x + 1.5), 5],
          [x + 3, 1.8 + 0.37 * Math.cos(x + 3), 5],
        ],
        0.02,
      )
  }
  batch(village)
  const fiesta = group(scene)
  const paper = group(fiesta)
  for (let i = 0; i < 98; i++) {
    const x = (random() - 0.5) * 28,
      y = random() ** 2 * 17 + 1,
      z = -103 - random() * 14
    pole(paper, i % 2 ? '!#ff9531' : '!#ffc455', x, y, z, 0.123, 0.354, 0.168, 9)
    pole(paper, '!#fff9a0', x, y - 0.118, z, 0.136, 0.102, 0.15, 9)
    pole(paper, red, x, y - 0.18, z, 0.131, 0.038, 0.133, 9)
    glow(fiesta, x, y, z + 0.06, 2.33)
  }
  batch(paper)
  // Keep the shadow texels on the actors and deck, away from the distant banks.
  for (const root of [
    ferry.hull,
    raft,
    fox.root,
    ...rabbits.map((r) => r.root),
    ...ducks.map((d) => d.root),
  ]) {
    root.traverse((object) => {
      if (object.material?.isMeshStandardMaterial) object.castShadow = object.receiveShadow = true
    })
  }
  function draw(t, step) {
    camera.getWorldDirection(sun.target.position).multiplyScalar(4).add(camera.position)
    sun.position.copy(sun.target.position).add(sunOffset)
    const mirror = step.shot === 'mirror'
    sky(t, camera, step.part, mirror)
    ferry.lamp.rotation.z = 0.07 * Math.sin(t * 2)
    render(scene, camera, step.shot)
  }
  function resize() {
    const w = innerWidth,
      h = innerHeight
    camera.aspect = w / h
    const limit = matchMedia('(pointer: coarse)').matches ? 1280 : 1920
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, limit / Math.max(w, h)))
    renderer.setSize(w, h, false)
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', resize)
  return {
    ...ferry,
    camera,
    draw,
    raft,
    rabbits,
    caseLid,
    wetTicket,
    ducks,
    fox,
    gift,
    scarf,
    fiesta,
    scene,
    renderer,
    render,
    flare,
    beacon,
    ticket,
    tiller,
    player,
  }
}
