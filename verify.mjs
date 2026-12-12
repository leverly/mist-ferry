import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { cast } from './cast.js'
import voices from './voices.js'
import seaVoices from './sea-voices.js'

const identities = Object.values(cast).map(({ voice }) => voice)
assert.equal(new Set(identities).size, identities.length, 'Each character needs a distinct voice')
for (const bank of [voices, seaVoices]) {
  for (const [actor, clips] of Object.entries(bank)) {
    assert(cast[actor], actor)
    for (const line of Object.keys(clips)) assert.doesNotMatch(line, /\p{Script=Han}/u)
  }
}
const lines = JSON.parse(execFileSync('node', ['voice-lines.mjs']))
for (const [actor, line] of lines) assert(voices[actor]?.[line], actor + ' ' + line)

const browser = await chromium.connectOverCDP('http://localhost:29229')
const tablet = process.argv.includes('--touch')
const rideOnly = process.argv.includes('--ride')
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
const shots = (rideOnly ? '/tmp/ride-' : '/tmp/ferry-') + (tablet ? 'touch' : 'keys')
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
const answers = { rabbit: 1, two: 1, where: 1, duck: 2, route: 1, color: 1, lamp: 1, radio: tablet ? 2 : 0, location: 1, ticket: 1, tails: 1 }
const sequences = { count: [1, 2, 0], sparks: [1, 2, 0], unlock: [2, 0, 1] }
try {
  const path = tablet ? 'dist/Mist-Ferry.html' : ''
  await page.goto('http://localhost:4173/' + path + (rideOnly ? '?ride' : ''))
  await advance(2)
  assert.match(await page.title(), /奇奇探险记/)
  assert.equal(await page.locator('#brand').textContent(), '奇奇探险记')
  await snap('title')
  if (tablet && !rideOnly) await tap('#challenge')
  await tap('#play')
  await advance(8)
  if (rideOnly) assert.equal((await advance(1)).id, 'glide')
  else assert.equal((await advance(1)).mapMode, 'intro')
  await tap('#pause', 0, 'Escape')
  assert((await advance(1)).paused)
  await tap('#resume')
  let last = '',
    ticks = 0
  for (let i = 0; i < 85; i++) {
    let state = await advance(1)
    for (let k = 0; k < 180 && state.locked && !state.mapMode; k++) {
      if (['home', 'ripples', 'silver', 'tails', 'submarine', 'preview'].includes(state.id)) ending.add(state.id)
      if (['ripples', 'silver', 'submarine', 'preview'].includes(state.id) && Math.abs(state.elapsed - 2) < 0.01) {
        if (state.id === 'preview') {
          const title = page.locator('#teaser h2')
          assert.equal(await title.innerText(), '那条鱼有一万条尾巴')
          await title.evaluate((node) => Promise.all(node.getAnimations().map((a) => a.finished)))
        }
        await snap(state.id)
      }
      if (state.id === 'promise' && state.elapsed < 0.24) await snap('fiesta')
      state = await advance(1)
    }
    if (state.mapMode === 'intro') {
      maps.push(state.completed)
      if (tablet && !state.completed) {
        assert(await page.locator('#story p').isHidden())
        await tap('#translate')
        assert(await page.locator('#story p').isVisible())
      }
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
      if (['hello', 'drive', 'glide'].includes(id)) {
        assert(await page.locator('#game.following').count())
        await tap('#view', 0, 'v')
        await advance(1)
        assert.equal(await page.locator('#game.following').count(), 0)
        await snap(id + '-first')
        await tap('#view', 0, 'v')
        await advance(1)
        assert(await page.locator('#game.following').count())
      }
      if (id === 'count') assert(await page.locator('#view').isHidden())
      if (id === 'location') assert(tablet, 'Full report should skip the location prompt')
      if (id === 'tails') {
        assert.equal(await page.locator('#speaker').innerText(), '皮普 · Pip')
        if (await page.locator('#prompt').count()) await tap('#prompt')
        await tap('#answers button:not(.mic)', 0, '1')
        assert.equal((await advance(2)).id, 'tails')
        assert.match(await page.locator('#speech').innerText(), /little tails/)
      }
      if (id === 'rabbit') {
        if (await page.locator('#prompt').count()) await tap('#prompt')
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
        await page.locator('#notes [data-evidence="clue"]').click({ force: true })
        assert.match(await page.locator('#story').innerText(), /皮普拿星星票/)
        await page.locator('#continue').focus()
        await snap('notes')
        await tap('#continue')
      }
      last = id
      ticks = 0
    } else if (++ticks > 4) throw Error('Stuck at ' + id)
    if (id === 'end') {
      assert.deepEqual([...ending], ['home', 'ripples', 'silver', 'tails', 'submarine', 'preview'])
      assert.match(await page.locator('#story').innerText(), /那条鱼有一万条尾巴/)
      assert.equal(state.completed, 6)
      assert.equal(await page.locator('.stop.lit').count(), 6)
      if (!rideOnly) assert.deepEqual(maps, [0, 1, 2, 3, 4, 5])
      await page.locator('.stop.lit').last().click({ force: true })
      assert.match(await page.locator('#story').innerText(), /守住了灯会/)
      await page.locator('#continue').focus()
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
      assert.equal((await advance(8)).ride.distance, 0, 'Idle boat must wait at the start')
      const forward = await buttonPoint('#forward', 1)
      if (tablet) await touch([forward])
      else await page.keyboard.down('ArrowUp')
      state = await advance(3)
      assert(state.ride.distance > 0)
      if (tablet) await touch([])
      else await page.keyboard.up('ArrowUp')
      assert.deepEqual((await advance(5)).ride, state.ride, 'Boat must stop on release')
      if (!tablet) {
        await page.bringToFront()
        await page.mouse.move(forward.x, forward.y)
        await page.mouse.down()
        // Wait for Chromium to deliver the captured move before stepping the simulated clock.
        await page.evaluate(() => {
          document.getElementById('forward').addEventListener('pointermove', () => (window.dragged = true), { once: true })
        })
        await page.mouse.move(forward.x - 90, forward.y)
        await page.waitForFunction(() => window.dragged, null, { polling: 25, timeout: 3000 })
        const moved = await advance(2)
        assert(moved.ride.x < state.ride.x && moved.ride.distance > state.ride.distance)
        await page.mouse.up()
        assert.deepEqual((await advance(2)).ride, moved.ride)
        state = moved
      }
      if (!tablet) await page.keyboard.down('w')
      await tap('#pause', 0, 'Escape')
      assert.equal((await advance(3)).ride.distance, state.ride.distance)
      await tap('#resume')
      assert.equal((await advance(2)).ride.distance, state.ride.distance)
      if (!tablet) await page.keyboard.up('w')
      await tap('#chapter', 0, 'q')
      assert.equal((await advance(4)).ride.distance, state.ride.distance)
      await tap('#continue')
      assert.equal((await advance(2)).ride.distance, state.ride.distance)
      if (!tablet) await page.keyboard.down('w')
      const left = await buttonPoint('#left', 2)
      const right = await buttonPoint('#right', 2)
      for (let j = 0; j < 140 && state.ride; j++) {
        // Skip the first ring on touch to exercise recovery without a restart.
        const target = [tablet ? 0 : -3.6, 3.6, -3.6, 0, 0][state.ride.next]
        const dx = target - state.ride.x
        const turn = Math.abs(dx) >= 0.8
        if (tablet) {
          await touch(turn ? [forward, dx > 0 ? right : left] : [forward])
          state = await advance(1)
          await touch([])
        } else {
          const key = dx > 0 ? 'd' : 'a'
          if (turn) await page.keyboard.down(key)
          state = await advance(1)
          if (turn) await page.keyboard.up(key)
        }
        if (j === 5) await snap('underway')
      }
      if (!tablet) await page.keyboard.up('w')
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

async function buttonPoint(selector, id) {
  const box = await page.locator(selector).boundingBox()
  assert(box, 'Missing ' + selector)
  return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
async function tapSteer(dx) {
  await touch([await buttonPoint(dx > 0 ? '#right' : '#left', 1)])
}
