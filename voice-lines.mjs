import { stages, missions, calls } from './lesson.js'
const lines = []
function add(actor, text) {
  if (text) lines.push([actor, text])
}
for (const { speaker, line, retry, say, wrong, hint } of stages) {
  add(speaker, line)
  if (speaker === 'narrator') add('narratorZh', hint)
  add(speaker, retry)
  for (const choice of say ?? []) add('player', choice)
  for (const clue of wrong ?? []) add(speaker, clue[3])
}
for (const { story } of missions) add('narrator', story)
for (const { zh } of missions) add('narratorZh', zh)
for (const [name, group] of Object.entries(calls)) {
  if (Array.isArray(group)) for (const text of group) add(stages.find((s) => s.id === name).speaker, text)
}
console.log(JSON.stringify(lines))
