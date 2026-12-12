import { chapters, calls, feedback, scenes } from './sea-lesson.js'

const lines = []
for (const [, word, , en, zh] of chapters) {
  lines.push(['player', word], ['narrator', en], ['narratorZh', zh])
}
for (const { role, line, options, retry } of scenes.flat()) {
  lines.push([role, line])
  if (retry) lines.push([role, retry])
  for (const answer of options ?? []) lines.push(['player', answer])
}
for (const [line] of [...calls, ...Object.values(feedback)]) lines.push(['finn', line])
console.log(JSON.stringify(lines))
