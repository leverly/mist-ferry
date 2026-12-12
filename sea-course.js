import * as T from 'three'
import { timber } from './surfaces.js'
import { group } from './art.js'

const gates = [
  { d: 38, x: -4 },
  { d: 84, x: 0 },
  { d: 130, x: 4 },
]
export const finish = 154
const clearance = 1.5
const approach = 8

export class Dive {
  distance = 0
  x = 0
  next = 0
  blocked = false
  guide = 0.23

  update(dt, forward, steer) {
    const gate = gates[this.next]
    const remaining = gate ? gate.d - this.distance : Infinity
    const inside = remaining < approach - 0.001
    const x = this.x + steer * dt * 4.8
    this.x = inside
      ? T.MathUtils.clamp(x, gate.x - clearance, gate.x + clearance)
      : T.MathUtils.clamp(x, -5.3, 5.3)
    const miss = gate && Math.abs(this.x - gate.x) > clearance
    const advance = forward ? dt * 4.3 : 0
    const stop = miss && remaining <= approach + advance + 0.001
    const warn = stop && !this.blocked && forward
    this.blocked = Boolean(stop && (forward || this.blocked))
    this.distance = Math.min(finish, this.distance + (stop ? Math.max(0, remaining - approach) : advance))
    const guide = gate ? T.MathUtils.clamp(0.5 + (gate.x - this.x) * 0.058, 0.13, 0.87) : 0.61
    this.guide = T.MathUtils.damp(this.guide, guide, 3, dt)
    if (warn) return 3
    if (gate && this.distance >= gate.d) {
      this.next++
      return this.next === 3 ? 4 : this.next
    }
    return null
  }
}

export function createCourse(scene, plant) {
  const root = group(scene)
  const plank = timber('#934531')
  const brass = new T.MeshStandardMaterial({ color: 0xe2953a, metalness: 0.24, roughness: 0.36 })
  const rope = new T.MeshStandardMaterial({ color: 0x452c23 })
  const glow = new T.MeshBasicMaterial({ color: 0xffeb8b })
  const box = new T.BoxGeometry()
  function bar(parent, material, x, y, z, w, h, depth, angle = 0) {
    const mesh = new T.Mesh(box, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, depth)
    mesh.rotation.z = angle
    parent.add(mesh)
    return mesh
  }
  const structures = gates.map(({ x, d }, index) => {
    const group = new T.Group()
    group.position.z = -d
    root.add(group)
    for (const y of [-4.25, 4.25]) bar(group, plank, 0, y, 0, 20, 2, 0.74)
    for (const col of [-6, -2, 2, 6]) {
      plant(group, col, -3.48, 0.81, 0.55, index)
      bar(group, plank, col, 0, 0, 0.34, 7, 0.65)
      for (const y of [-2.7, 2.7]) bar(group, brass, col, y, 0, 0.41, 0.23, 0.75)
    }
    for (const lane of [-4, 0, 4]) {
      const rim = new T.Mesh(new T.TorusGeometry(1.88, 0.12, 10, 38), brass)
      rim.scale.y = 1.53
      rim.position.set(lane, 0, 0.38)
      if (index === 1) group.add(rim)
      if (lane === x) {
        for (const side of [-1, 1]) {
          bar(group, glow, x + side * 1.73, 0, 0.39, 0.065, 2.6, 0.1)
          for (const y of [-1, 1])
            bar(group, glow, x + side * 1.44, y * 1.92, 0.39, 0.07, 1.37, 0.1, side * y * 0.43)
        }
      } else if (index === 2) {
        for (let i = -6; i <= 6; i++) {
          for (const side of [-1, 1]) {
            const h = Math.min(3.5, 6.8 - Math.abs(i) * 0.9)
            bar(
              group,
              rope,
              lane + side * (3.5 - h) * 0.51 * Math.sign(i),
              i * 0.463,
              0.12,
              h * 1.45,
              0.083,
              0.09,
              -side * 0.79,
            )
          }
        }
      } else {
        for (let i = -3; i <= 3; i++)
          bar(group, plank, lane, i * 0.95, 0, 3.91, 0.9, 0.37, 0.024 * Math.sin(i))
      }
    }
    return group
  })
  // Repeated hull ribs pass the cockpit only when the pilot moves.
  const sections = []
  for (let i = 0; i < 18; i++) {
    const ribs = group(root, 0, 0, -i * 8)
    sections.push(ribs)
    for (const x of [-7, 7]) {
      plant(ribs, x * 0.96, -3.58, 1, 1.14 + 0.52 * Math.sin(i * 3 + x), i)
      bar(ribs, plank, x, 0, 0, 0.58, 11, 0.56)
      bar(ribs, brass, x * 0.98, 0, 0, 0.68, 0.8, 0.67)
      bar(ribs, glow, x * 0.93, 0, 0, 0.18, 0.45, 0.31)
      bar(ribs, plank, x * 0.77, 3.98, 0, 4.7, 0.37, 0.56, Math.sign(x) * -0.65)
      for (const y of [-2.6, 2.6]) bar(ribs, plank, x, y, -4, 0.48, 1.1, 8)
    }
  }
  return {
    root,
    update(ride) {
      sections.forEach((obj, i) => (obj.visible = i * 8 > ride.distance - 9 && i * 8 < ride.distance + 50))
      structures.forEach((obj, i) => (obj.visible = gates[i].d - ride.distance < 60 && i >= ride.next))
    },
  }
}
