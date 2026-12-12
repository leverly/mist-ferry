import { stages, missions, calls } from './lesson.js'
const lines = []
function add(actor, text) {
  if (text) lines.push([actor, text])
}
for (const { speaker, line, retry, say, wrong } of stages) {
  add(speaker, line)
  add(speaker, retry)
  for (const choice of say ?? []) add('player', choice)
  for (const clue of wrong ?? []) add(speaker, clue[3])
}
for (const { story } of missions) add('narrator', story)
for (const { zh } of missions) add('narratorZh', zh)
add('narratorZh', '安珀救了小鸭，你守住了她的灯。大家一起点亮了整座山谷。')
add('narratorZh', '下一集……谁在驾驶那节红车厢？')
for (const [name, group] of Object.entries(calls)) {
  if (Array.isArray(group)) for (const text of group) add(stages.find((s) => s.id === name).speaker, text)
}
console.log(JSON.stringify(lines))
