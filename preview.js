import * as T from 'three'
import { createOcean } from './sea-reef.js'
import { school, submersible } from './sea-fish.js'

// The lookout sees the silhouette first, then the individual tails.
export function createPreview() {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(55, 1, 0.05, 95)
  const { ocean } = createOcean(scene)
  const shoal = school(scene, matchMedia('(pointer: coarse)').matches)
  const sub = submersible(scene)

  return ({ w, step, time, elapsed, pan, tilt }) => {
    const aspect = w.camera.aspect
    const progress = T.MathUtils.smoothstep(elapsed, 0, 4)
    const state = { clock: time, elapsed, x: 0.5, y: 0.42 }
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    camera.position.set(0, 0.06 * Math.sin(time), 0)
    camera.rotation.set(tilt * 0.3, pan * 0.3, 0.015 * Math.sin(time))
    sub.root.visible = step.id === 'submarine'
    if (step.id === 'silver') {
      camera.position.x = (1 - progress) * 6 * aspect
      camera.position.z = 3 * (1 - progress)
    } else if (step.id === 'tails') {
      camera.position.z = -5.8 * T.MathUtils.smoothstep(elapsed, 0, 1.4)
    } else if (sub.root.visible) {
      sub.root.scale.setScalar(0.54 * aspect)
      sub.root.position.set((-2.5 + 3.6 * progress) * aspect, -0.72 + 0.52 * progress, -5 - progress)
      sub.root.rotation.y = -0.4 * progress
      sub.propeller.rotation.x = time * 9
    } else if (step.id === 'preview') {
      state.elapsed = elapsed * 0.65
      camera.rotation.z += 0.12 * progress
    }
    ocean(time, camera)
    shoal(state, step.id === 'preview' ? 'mouth' : 'giant', Math.min(aspect, 1.8))
    w.render(scene, camera, 'wreck')
  }
}
