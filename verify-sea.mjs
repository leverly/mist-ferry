import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import voices from './sea-voices.js'
import { execFileSync } from 'node:child_process'
const lines = JSON.parse(execFileSync('node', ['sea-lines.mjs']))
for (const [actor, en] of lines) assert(voices[actor]?.[en], en)
console.log(lines.length, 'recorded lines')
const touch = process.argv.includes('--touch')
const browser = await chromium.connectOverCDP('http://localhost:29229')
const viewport = touch ? { width: 1024, height: 768 } : { width: 1440, height: 810 }
const page = await browser.newPage({ viewport, hasTouch: touch, deviceScaleFactor: 0.75 })
const client = await page.context().newCDPSession(page)
const dir = touch ? '/tmp/deep-touch' : '/tmp/deep'
await mkdir(dir, { recursive: true })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
page.on('console', (e) => {
  if (e.type() === 'error') {
    errors.push(e.text())
    console.log(e.text())
  }
})
await page.addInitScript(() => {
  let time = 0,
    queue = [],
    draw = true
  // Keep real WebGL output on sampled frames when fast-forwarding a software GPU.
  const gl = WebGL2RenderingContext.prototype
  for (const name of [
    'drawElements',
    'drawArrays',
    'drawElementsInstanced',
    'drawArraysInstanced',
    'clear',
  ]) {
    const original = gl[name]
    gl[name] = function (...args) {
      if (draw) return original.apply(this, args)
    }
  }
  window.requestAnimationFrame = (cb) => queue.push(cb)
  window.advance = (frames) => {
    for (let i = 0; i < frames; i++) {
      draw = i === frames - 1
      time += 101
      const now = queue
      queue = []
      now.forEach((cb) => cb(time))
    }
    return window.__dive()
  }
})
const advance = (n) => page.evaluate((n) => advance(n), n)
const snap = (name) => page.screenshot({ path: dir + '/' + name + '.jpg', quality: 92 })
const tap = async (x, y) => {
  if (touch) await page.touchscreen.tap(x * viewport.width, y * viewport.height)
  else await page.mouse.click(x * viewport.width, y * viewport.height)
}
const click = async (selector, n = 0) => {
  const el = page.locator(selector).nth(n)
  const box = await el.boundingBox()
  assert(box, 'Missing ' + selector)
  await tap((box.x + box.width / 2) / viewport.width, (box.y + box.height / 2) / viewport.height)
}
const touches = async (selectors) => {
  const touchPoints = []
  for (const sel of selectors) {
    const b = await page.locator('#' + sel).boundingBox()
    touchPoints.push({ x: b.x + b.width / 2, y: b.y + b.height / 2, id: sel === 'forward' ? 1 : 2 })
  }
  await client.send('Input.dispatchTouchEvent', {
    type: selectors.length ? 'touchStart' : 'touchEnd',
    touchPoints,
  })
}
const inputs = async (buttons, n) => {
  const keys = buttons.map((button) => ({ forward: 'w', left: 'a', right: 'd' })[button])
  if (touch) await touches(buttons)
  else for (const key of keys) await page.keyboard.down(key)
  const info = await advance(n)
  if (touch) await touches([])
  else for (const key of keys) await page.keyboard.up(key)
  return info
}
async function navigate() {
  const idle = await advance(5)
  assert.equal(idle.ride.distance, 0)
  const moving = await inputs(['forward'], 24)
  assert(moving.ride.distance > 8)
  assert.equal((await advance(6)).ride.distance, moving.ride.distance)
  await snap('course')
  assert((await inputs(['forward'], 50)).ride.blocked)
  await snap('blocked')
  await inputs(['forward', 'left'], 9)
  assert.equal((await inputs(['forward'], 19)).ride.next, 1)
  await inputs(['forward', 'right'], 9)
  await inputs(['forward'], 43)
  await snap('arches')
  assert.equal((await inputs(['forward'], 56)).ride.next, 2)
  await inputs(['forward', 'right'], 9)
  await inputs(['forward'], 52)
  await snap('ropes')
  await inputs(['forward'], 100)
  assert.equal((await advance(1)).id, 'ocean')
}
try {
  await page.goto(process.env.SEA_URL || 'http://localhost:4173/dist/sea.html')
  await page.waitForSelector('#play:enabled', { state: 'attached', timeout: 16000 })
  await advance(2)
  await snap('cover')
  if (touch) {
    await click('#challenge')
    await click('#play')
  } else await page.keyboard.press('Enter')
  let state = await advance(1)
  assert.equal(state.challenge, touch)
  assert.equal(state.overlay, 'intro')
  await snap('map')
  const answers = { school: 1, tail: 2, warn: 0, gap: 1, order: 2, lead: 0, report: 1 }
  for (let pass = 0; pass < 70; pass++) {
    state = await advance(1)
    console.log(state.id, state.overlay, state.completed)
    if (state.overlay === 'end') break
    if (state.overlay === 'intro') {
      assert.equal(await page.locator('.stop.lit').count(), state.completed)
      assert.equal(await page.locator('#friends .lit').count(), [1, 3, 4, 4, 4, 4][state.completed])
      if (!state.completed && touch) {
        await click('#translate')
        assert(await page.locator('#story p').isVisible())
      }
      if (!state.completed && !touch) await advance(160)
      else await click('#continue')
      continue
    }
    if (state.id === 'dive') {
      await click('#pause')
      assert.equal((await advance(2)).overlay, 'pause')
      await click('#resume')
    }
    if (state.id === 'find') {
      if (touch) await click('#chapter')
      else await page.keyboard.press('q')
      await click('#notes button')
      assert((await page.locator('#story strong').textContent()).includes('school of fish'))
      await snap('journal')
      if (touch) await click('#continue')
      else await page.keyboard.press('Escape')
    }
    await snap(state.id)
    if (['dive', 'drive'].includes(state.id)) {
      const switchView = () => touch ? click('#view') : page.keyboard.press('v')
      assert(await page.locator('#game.following').count())
      await switchView()
      await advance(1)
      assert.equal(await page.locator('#game.following').count(), 0)
      await snap(state.id + '-first')
      await switchView()
      await advance(1)
      assert(await page.locator('#game.following').count())
    }
    if (state.id === 'find') assert(await page.locator('#view').isHidden())
    if (state.id in answers) {
      const choice = answers[state.id]
      if (await page.locator('#prompt').count()) await click('#prompt')
      await click('#answers button:not(.mic)', choice === 0 ? 1 : 0)
      assert.equal((await advance(1)).locked, false)
      if (touch) await click('#answers button:not(.mic)', choice)
      else await page.keyboard.press(String(choice + 1))
      assert((await advance(1)).locked)
    } else
      switch (state.id) {
        case 'wall':
          for (const x of [0.2, 0.5, 0.8]) await tap(x, 0.45)
          break
        case 'find':
          await tap(0.21, 0.42)
          assert(!(await advance(1)).locked)
          if (touch) await click('.pin button', 2)
          else await page.keyboard.press('3')
          break
        case 'scan':
          await tap(0.79, 0.42)
          await tap(0.87, 0.43)
          break
        case 'bubbles':
          await tap(0.5, 0.41)
          break
        case 'knock':
          await tap(0.79, 0.42)
          assert(!(await advance(1)).locked)
          await click('.pin button', 1)
          break
        case 'guess':
          await tap(0.804, 0.4)
          break
        case 'friend':
          await advance(10)
          await snap('zoom')
          await tap(0.5, 0.42)
          break
        case 'drive':
          await navigate()
          continue
        case 'gulp':
        case 'call':
        case 'open':
        case 'ocean':
        case 'teacher':
        case 'joke':
        case 'afraid':
          await advance(20)
          await snap(state.id + '-mid')
          break
        default:
          if (touch) await click('#answers button')
          else await page.keyboard.press('Enter')
      }
    for (let tick = 0; tick < 12; tick++) {
      const after = await advance(5)
      if (after.id !== state.id || after.overlay) break
    }
  }
  assert.equal(state.completed, 6)
  assert.equal(await page.locator('.stop.lit').count(), 6)
  assert.equal(await page.locator('#story canvas').count(), 1)
  await snap('win')
  await click('.stop.lit', 5)
  assert.match(await page.locator('#story strong').textContent(), /through/)
  await click('#continue')
  assert.equal((await advance(1)).completed, 0)
  assert.equal(await page.locator('#story canvas').count(), 0)
  await click('#continue')
  assert.equal((await advance(1)).id, 'dive')
  assert.deepEqual(errors, [])
  console.log('Pass', touch ? 'touch' : 'desktop')
} finally {
  await page.close()
  await browser.close()
}
