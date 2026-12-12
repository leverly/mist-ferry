import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'esbuild'

const bundle = await build({
  entryPoints: ['main.js'],
  target: ['safari16', 'chrome105'],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
})
const [markup, css, license] = await Promise.all(
  ['index.html', 'style.css', 'node_modules/three/LICENSE'].map((file) => readFile(file, 'utf8')),
)
const script = bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')
const output = markup
  .replace(/<script type="importmap">.*?<\/script>/s, '')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace(
    '<script type="module" src="main.js"></script>',
    () => '<!-- Three.js\n' + license + '-->\n<script>' + script + '</script>',
  )
await mkdir('dist', { recursive: true })
await writeFile('dist/Mist-Ferry.html', output)
