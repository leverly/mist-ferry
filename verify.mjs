import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.connectOverCDP('http://localhost:29229')
const tablet = process.argv.includes('--touch')
const viewport = tablet ? { width: 1024, height: 768 } : { width: 1440, height: 810 }
const page = await browser.newPage({ viewport, hasTouch: tablet, deviceScaleFactor: 0.68 })
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
await page.addInitScript(() => {
  let queue = [],
    time
  window.requestAnimationFrame = (callback) => queue.push(callback)
  window.advance = (n) => {
    if (!time) time = performance.now()
    for (let i = 0; i < n; i++) {
      time += 200
      const current = queue
      queue = []
      current.forEach((fn) => fn(time))
    }
    return window.__game()
  }
})
const advance = (n) => page.evaluate((n) => advance(n), n)
const shots = '/tmp/ferry-' + (tablet ? 'touch' : 'keys')
await mkdir(shots, { recursive: true })
const snap = (name) => page.screenshot({ path: shots + '/' + name + '.jpg', quality: 90 })
const tap = async (selector, n = 0, key = 'Enter') => {
  if (!tablet) return page.keyboard.press(key)
  const box = await page.locator(selector).nth(n).boundingBox()
  assert(box, 'Missing ' + selector)
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  assert(
    await page.evaluate(
      ({ x, y, selector, n }) =>
        document.querySelectorAll(selector)[n].contains(document.elementFromPoint(x, y)),
      { x, y, selector, n },
    ),
    'Obstructed ' + selector,
  )
  await page.touchscreen.tap(x, y)
}
const cdp = await page.context().newCDPSession(page)
const touch = (touchPoints) =>
  cdp.send('Input.dispatchTouchEvent', { type: touchPoints.length ? 'touchStart' : 'touchEnd', touchPoints })
const maps = []
const ending = new Set()
const answers = { rabbit: 1, two: 1, where: 1, duck: 2, route: 1, color: 1, lamp: 1, radio: tablet ? 2 : 0, location: 1, ticket: 1, cars: 1 }
const sequences = { count: [1, 2, 0], sparks: [1, 2, 0], unlock: [2, 0, 1] }
try {
  await page.goto('http://localhost:4173/' + (tablet ? 'dist/Mist-Ferry.html' : ''))
  await advance(2)
  await snap('title')
  await tap('#play')
  await advance(8)
  assert.equal((await advance(1)).mapMode, 'intro')
  await tap('#pause', 0, 'Escape')
  assert((await advance(1)).paused)
  await tap('#resume')
  let last = '',
    ticks = 0
  for (let i = 0; i < 85; i++) {
    let state = await advance(1)
    for (let k = 0; k < 180 && state.locked && !state.mapMode; k++) {
      if (['home', 'whistle', 'express', 'cars', 'runaway', 'preview'].includes(state.id)) ending.add(state.id)
      if (state.id === 'promise' && state.elapsed < 0.24) await snap('fiesta')
      state = await advance(1)
    }
    if (state.mapMode === 'intro') {
      maps.push(state.completed)
      await snap('map' + state.completed)
      assert.equal(await page.locator('.stop.lit').count(), state.completed)
      assert.equal(await page.locator('#friends .lit').count(), [1, 2, 4, 5, 6, 6][state.completed])
      if (!tablet && !state.completed) await advance(50)
      else await tap('#continue')
      continue
    }
    const id = state.id
    if (id !== last) {
      console.log(id, state.calls, state.triangles)
      await snap(id)
      if (id === 'location') assert(tablet, 'Full report should skip the location prompt')
      if (id === 'rabbit') {
        await tap('#answers button:not(.mic)', 0, '1')
        assert.equal((await advance(2)).id, id)
        assert.match(await page.locator('#speech').innerText(), /long ears/)
      }
      if (id === 'find' || id === 'tree') {
        await tap('.pin button', 1, '2')
        assert.equal((await advance(2)).id, id)
      }
      if (sequences[id]) {
        await tap('#answers button', 0, '1')
        assert.equal((await advance(1)).progress, 0)
      }
      if (id === 'unlock') {
        await tap('#chapter', 0, 'q')
        assert.match(await page.locator('#notes').innerText(), /皮普拿星星票/)
        assert.equal(await page.locator('#notes button').count(), 5)
        await page.locator('[data-evidence="clue"]').click({ force: true })
        await page.locator('#continue').focus()
        await snap('notes')
        await tap('#continue')
      }
      last = id
      ticks = 0
    } else if (++ticks > 4) throw Error('Stuck at ' + id)
    if (id === 'end') {
      assert.deepEqual([...ending], ['home', 'whistle', 'express', 'cars', 'runaway', 'preview'])
      assert.match(await page.locator('#story').innerText(), /逆行的红车厢/)
      assert.equal(state.completed, 6)
      assert.equal(await page.locator('.stop.lit').count(), 6)
      assert.deepEqual(maps, [0, 1, 2, 3, 4, 5])
      await tap('#continue')
      await tap('#continue')
      const start = await advance(9)
      assert.equal(start.id, 'hello')
      assert.equal(start.completed, 0)
      assert.equal(start.z, 0)
      console.log('restarted')
      break
    }
    if (id === 'glide') {
      await tap('#pause', 0, 'Escape')
      assert.equal((await advance(3)).ride.distance, state.ride.distance)
      await tap('#resume')
      await tap('#chapter', 0, 'q')
      assert.equal((await advance(4)).ride.distance, state.ride.distance)
      await tap('#continue')
      for (let j = 0; j < 140 && state.ride; j++) {
        // Skip the first ring on touch to exercise recovery without a restart.
        const target = [tablet ? 0 : -3.6, 3.6, -3.6, 0, 0][state.ride.next]
        const dx = target - state.ride.x
        if (Math.abs(dx) < 0.8) state = await advance(1)
        else if (tablet) {
          await tapSteer(dx)
          state = await advance(1)
          await touch([])
        } else {
          const key = dx > 0 ? 'd' : 'a'
          await page.keyboard.down(key)
          state = await advance(1)
          await page.keyboard.up(key)
        }
      }
      assert.equal(state.id, 'home')
      assert.equal(await page.locator('#rings .lit').count(), tablet ? 3 : 4)
      continue
    }
    if (id === 'drive') {
      for (let j = 0; j < 120 && state.id === 'drive'; j++) {
        const dx = [-3.1, 3.1, -2.95, 2.63, 0][state.leg] - state.x
        const letter = dx > 0 ? 'd' : 'a'
        if (Math.abs(dx) > 0.7 && tablet) {
          await tapSteer(dx)
        } else if (Math.abs(dx) > 0.7) await page.keyboard.down(letter)
        state = await advance(2)
        if (Math.abs(dx) > 0.7 && tablet) await touch([])
        else if (!tablet) await page.keyboard.up(letter)
      }
      assert.equal(state.id, 'red')
      continue
    }
    if (await page.locator('#prompt').count()) await tap('#prompt')
    if (await page.locator('.pin button').count()) await tap('.pin button')
    else {
      const choice = sequences[id]?.[state.progress] ?? answers[id] ?? 0
      await tap('#answers button:not(.mic)', choice, String(choice + 1))
    }
  }
  assert.equal(last, 'end')
  assert.deepEqual(errors, [])
  console.log('no page or console errors')
} finally {
  console.log(errors)
  await page.close()
  await browser.close()
}

async function tapSteer(dx) {
  const box = await page.locator(dx > 0 ? '#right' : '#left').boundingBox()
  await touch([{ x: box.x + box.width / 2, y: box.y + box.height / 2 }])
}
