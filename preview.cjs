const { chromium } = require('playwright-core'),
  assert = require('node:assert')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await browser.newPage(),
      base = process.env.TEST_URL || 'http://127.0.0.1:3000'
    p.setDefaultTimeout(10000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 300))
    })
    const go = async (url) => {
      await p.goto(base + url, { timeout: 45000 })
      await p.waitForTimeout(750)
      console.log(url, (await p.locator('body').innerText()).slice(0, 75))
    }
    await go('/')
    for (const [width, height] of [
      [1440, 900],
      [820, 1080],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(750)
      await p.screenshot({ path: '/tmp/site' + width + '.jpg' })
    }
    await p.getByText('View in 3D').click()
    await p.waitForSelector('.rotating canvas')
    await p.waitForTimeout(650)
    await p.screenshot({ path: '/tmp/site3d.jpg' })
    const catalogue = await (await p.request.get(base + '/api/catalog')).json()
    assert(catalogue.demo)
    await go('/cups/chocolate')
    await p.getByText('Add to Cart').first().click()
    await p.locator('dialog').getByPlaceholder('Try DEMO10').fill('DEMO10')
    await p.getByText('Apply', { exact: true }).click()
    await p.waitForTimeout(500)
    await p.getByText('Checkout', { exact: true }).click()
    await p.waitForSelector('main [name="Email"]')
    for (const [k, v] of Object.entries({
      Email: 'cup-test@example.com',
      name: 'Test Buyer',
      mobile: '9000000000',
      city: 'Test City',
      street: 'Demo Road',
      state: 'Delhi',
      pin: '110001',
    }))
      await p.fill('main [name="' + k + '"]', v)
    await p.getByText('Place demo order').click()
    await p.getByText('Order received').waitFor()
    console.log('Order placed', await p.locator('main').innerText())
    for (const url of [
      '/cups',
      '/story',
      '/how-it-works',
      '/sustainability',
      '/wholesale',
      '/contact',
      '/account',
      '/admin',
    ]) {
      await go(url)
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
      if (url === '/wholesale') {
        const f = p.locator('#enquire')
        for (const [k, v] of Object.entries({
          'Full Name': 'Demo Buyer',
          'Business Name': 'Demo cafe',
          'Mobile Number': '9000000000',
          Email: 'test@example.com',
          City: 'Delhi',
          State: 'Delhi',
          'PIN Code': '110001',
          'Required Quantity': '20',
        }))
          await f.locator('[name="' + k + '"]').fill(v)
        await f.getByText('Request Sample').click()
        await f.getByText(/Reference #/).waitFor()
      }
      if (url === '/sustainability') {
        await p.locator('main input').first().fill('100')
        await p.getByText('31200').waitFor()
      }
    }
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    await go('/cups/vanilla')
    await p.getByText('360°').click()
    await p.waitForSelector('.viewer img')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
