import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
import { build } from 'esbuild'

async function episode(entry, page, style, name) {
  const bundle = await build({
    entryPoints: [entry],
    target: ['safari16', 'chrome105'],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
  })
  const [markup, css, license] = await Promise.all(
    [page, style, 'node_modules/three/LICENSE'].map((file) => readFile(file, 'utf8')),
  )
  const script = bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')
  const output = markup
    .replace(/<script type="importmap">.*?<\/script>/s, '')
    .replace(/<link rel="stylesheet" href="[^"]+"\s*\/?>/, () => '<style>' + css + '</style>')
    .replace(
      '<script type="module" src="' + entry + '"></script>',
      () => '<!-- Three.js\n' + license + '-->\n<script>' + script + '</script>',
    )
  await writeFile('dist/' + name, output)
}
await mkdir('dist', { recursive: true })
await episode('main.js', 'index.html', 'style.css', 'Mist-Ferry.html')
await copyFile('dist/Mist-Ferry.html', 'dist/index.html')
await episode('sea.js', 'sea.html', 'style.css', 'sea.html')
