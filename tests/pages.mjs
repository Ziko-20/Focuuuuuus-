import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const base='https://ziko-20.github.io/Focuuuuuus-/'
const browser=await chromium.launch({channel:'msedge'})
try {
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true})
  const page=await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>console.error(e.message))
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,140))})
  const res=await page.goto(base+'login/',{waitUntil:'domcontentloaded'})
  assert.equal(res.status(),200)
  await page.click('#demo-login-btn')
  const menu=page.getByRole('navigation',{name:'Quick navigation'})
  await menu.getByText('Tasks').click()
  await page.waitForSelector('#add-task-btn')
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null)
  console.log('Production login, navigation and service worker OK')
  await context.setOffline(true)
  await page.reload({waitUntil:'domcontentloaded'})
  await page.click('#add-task-btn')
  await page.fill('#task-title','Offline check')
  await page.click('button[type="submit"]')
  await page.reload({waitUntil:'domcontentloaded'})
  await page.getByText('Offline check',{exact:true}).first().waitFor()
  await menu.getByText('Calendar').click()
  await page.locator('.rbc-calendar').waitFor()
  console.log('Offline reload, saved demo task and lazy calendar OK')
} finally {
  await browser.close()
}
