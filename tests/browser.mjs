import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({
  server: { host: '127.0.0.1', port: 0 },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': '"https://flow.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"test-key"',
  },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'msedge', headless: true })
  const page = await browser.newPage()
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('dialog', (d) => {
    console.log(d.message())
    d.accept()
  })
  await page.goto(server.resolvedUrls.local[0] + 'login', {
    waitUntil: 'domcontentloaded',
  })
  await page.click('#demo-login-btn')
  await page.click('#seed-data-btn')
  await page.click('a[href="/app/tasks"]')
  await page.click('#add-task-btn')
  await page.fill('#task-title', 'Browser smoke')
  await page.click('button[type="submit"]')
  await page.getByText('Browser smoke', { exact: true }).first().waitFor()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.click('a[href="/app/tasks"]')
  await page.getByText('Browser smoke', { exact: true }).first().waitFor()
  await page.click('a[href="/app/focus"]')
  await page.click('#timer-start-btn')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.click('a[href="/app/focus"]')
  await page.click('#timer-pause-btn')
  await page.click('#timer-reset-btn')
  for (const name of [
    'calendar',
    'analytics',
    'habits',
    'notes',
    'eisenhower',
    'settings',
  ]) {
    await page.click('a[href="/app/' + name + '"]')
    await page.locator('main h1').first().waitFor()
  }
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'test@example.org',
    user_metadata: { name: 'Example' },
  }
  await page.route('https://flow.invalid/**', (route) => {
    const path = new URL(route.request().url()).pathname
    const json = path.endsWith('/token')
      ? {
          access_token: 'test',
          refresh_token: 'refresh',
          expires_in: 3600,
          token_type: 'bearer',
          user,
        }
      : path.endsWith('/user')
        ? user
        : null
    return route.fulfill({
      json,
      headers: { 'access-control-allow-origin': '*' },
    })
  })
  await page.goto(server.resolvedUrls.local[0] + 'login', {
    waitUntil: 'domcontentloaded',
  })
  await page.fill('#login-email', user.email)
  await page.fill('#login-password', 'temporary-example')
  await page.click('#login-submit-btn')
  await page.click('a[href="/app/tasks"]')
  await page.getByText('Synced', { exact: true }).waitFor()
  assert.equal(
    await page.getByText('Browser smoke', { exact: true }).count(),
    0,
  )
  assert.deepEqual(errors, [])
  console.log('Edge demo, tasks, timer reload and navigation passed')
} finally {
  await browser?.close()
  await server.close()
}
