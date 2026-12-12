import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

// The same reflected camera covers the counting puzzle, the firefly festival
// and the return trip. Only the last crest rises above the reflection plane.
export function waterSurface(scene, geometry, night = false) {
  const water = new Reflector(geometry, {
    textureWidth: 640,
    textureHeight: 384,
    multisample: 0,
    shader: {
      name: 'River',
      uniforms: {
        ...Reflector.ReflectorShader.uniforms,
        time: { value: 0 },
        mirror: { value: false },
        reach: { value: 0 },
        night: { value: night },
      },
      vertexShader: `
        varying vec4 reflectionUV;
        varying vec3 p;
        uniform mat4 textureMatrix;
        void main(){
          reflectionUV = textureMatrix * vec4(position, 1.);
          p = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        varying vec4 reflectionUV;
        varying vec3 p;
        uniform sampler2D tDiffuse;
        uniform float time, reach;
        uniform bool night, mirror;
        void main(){
          vec3 dir = normalize(p - cameraPosition);
          float distanceToEye = length(p - cameraPosition);
          float x = p.x;
          float z = p.z - time * (night ? 3. : .22);
          float swell = sin(3.2*z + sin(1.4*x + time)) + .6*sin(2.9*x + 5.2*z - time);
          float chop = sin(8.1*x + 14.*z + 2.1*swell) * sin(4.2*x - 5.3*z + time);
          float wave = swell * .63 + chop * .52;
          vec2 distortion = vec2(.0025 * chop, .009 * wave);
          distortion *= (mirror ? .48 : 1.) * (1. - smoothstep(12., 55., distanceToEye));
          vec2 uv = reflectionUV.xy / reflectionUV.w;
          vec3 reflected = texture2D(tDiffuse, uv + distortion).rgb;
          float fresnel = .24 + .47 * pow(1. - abs(dir.y), 2.);
          vec3 base = mix(vec3(.013,.095,.15), vec3(.012,.29,.27), reach);
          if (night) base = vec3(.005,.06,.145);
          vec3 color = mix(base, reflected * vec3(.85,.94,1.), mirror ? .68 : fresnel);
          float streak = abs(dir.x + (night ? .214 : .36) + wave*.096);
          float shine = exp(-streak*11.) * (.24 + 1.5*smoothstep(.42,1.25,wave));
          color += vec3(1.,.58,.26) * shine;
          color += vec3(.22,.49,.56)*smoothstep(.94,1.38,wave);
          if (night) {
            float lane = p.x + 7.*sin(p.z/25.);
            float ribbon = abs(lane+.2*wave+.53*sin(z*.4));
            color += vec3(.03,.45,.67) * smoothstep(5.8,8.,ribbon);
            color += vec3(.02,.16,.21) * (.8+.72*wave);
            color += vec3(.46,.97,1.) * smoothstep(1.45,2.69,p.y);
          }
          vec3 fog = night ? vec3(.55,.33,.45) : vec3(.72,.5,.5);
          color = mix(color, fog, smoothstep(23.,70.,distanceToEye));
          gl_FragColor = vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    },
  })
  water.rotation.x = -Math.PI / 2
  const reflect = water.onBeforeRender
  water.onBeforeRender = (renderer, world, camera) => {
    const target = water.getRenderTarget()
    if (!renderer.extensions.has('EXT_color_buffer_float')) target.texture.type = T.UnsignedByteType
    // Exclude the camera-mounted hand props from the reflected view.
    const props = camera.children.filter((child) => child.visible && child.name !== 'sky')
    for (const child of props) child.visible = false
    reflect(renderer, world, camera)
    for (const child of props) child.visible = true
  }
  scene.add(water)
  return water
}
