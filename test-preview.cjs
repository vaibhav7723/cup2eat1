const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const base = process.env.TEST_URL || 'http://127.0.0.1:3037'
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage({ reducedMotion: 'reduce' })
    p.setDefaultTimeout(14000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('request', (r) => {
      if (r.method() === 'POST') errors.push(r.url())
    })
    const r = await p.request.get(base + '/api/catalog')
    assert.equal(r.status(), 200)
    assert.equal((await r.json()).settings.announcement.includes('Demo store'), true)
    assert.equal((await p.goto(base)).status(), 200)
    await p.locator('.hero h1').waitFor()
    await p.goto(base + '/cups/chocolate')
    await p.getByText('Add to Cart', { exact: true }).first().click()
    await p.getByText('Checkout', { exact: true }).click()
    await p.getByText('Place demo order').click()
    await p.getByText('Order received').waitFor()
    assert.deepEqual(errors, [])
    console.log('Standalone catalogue, homepage and session-only checkout passed', base)
  } finally {
    await browser.close()
  }
})()
