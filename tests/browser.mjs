import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:true})
  const errors=[]
  page.on('pageerror',err=>errors.push(err))
  await page.goto(new URL('../Pine Valley.html',import.meta.url).href)
  await page.waitForSelector('#loading',{state:'hidden'})
  const click=id=>page.locator('#'+id).click()
  await click('help')
  await page.locator('dialog .primary').click()
  await click('schedule')
  assert.equal(await page.locator('.row').count(),8)
  await page.keyboard.press('Escape')
  await click('plus')
  await click('minus')
  await click('center')
  for(const at of [1,2,3,0]){
    await page.keyboard.press('v')
    assert.equal(await page.locator('#cams button').nth(at).getAttribute('aria-pressed'),'true')
  }
  // The rest of the shift starts from platform 3, with the desk still in charge.
  await page.locator('#cams button').nth(3).click()
  // Nothing moves until the first announcement.
  await page.waitForTimeout(500)
  assert.equal(await page.innerText('#time'),'08:00')
  await click('west')
  assert.match(await page.innerText('#notice'),/Announce a platform/)
  await page.locator('.service').first().locator('.choice').nth(2).click()
  await page.keyboard.press('1')
  await click('west')
  await page.locator('#west.go').waitFor()
  await click('speed')
  await click('speed')
  await page.locator('#east.can').click()
  await page.locator('.bay').nth(2).locator('.send:enabled').click({timeout:30000})
  await page.waitForFunction(()=>document.getElementById('count').textContent==='1')
  await page.locator('.bay').first().locator('.send:enabled').waitFor({timeout:30000})
  await page.keyboard.press('z')
  await page.waitForFunction(()=>document.getElementById('count').textContent==='2')
  await page.keyboard.press('Space')
  const time=await page.innerText('#time')
  await page.waitForTimeout(600)
  assert.equal(await page.innerText('#time'),time)
  assert.equal(await page.locator('#hearts .lost').count(),0)
  await click('settings')
  await page.getByText('Restart day',{exact:true}).click()
  await page.locator('dialog .primary').click()
  await page.waitForFunction(()=>document.getElementById('count').textContent==='0')
  await page.setViewportSize({width:390,height:844})
  await page.locator('.service').first().locator('.choice').first().click()
  await click('west')
  await page.locator('#west.go').waitFor()
  // The corner buttons stay clear of the desk, and Free build still opens and closes.
  const desk=await page.locator('#desk').boundingBox()
  for(const id of ['help','free','center','cams']){
    const box=await page.locator('#'+id).boundingBox()
    assert.ok(box.y+box.height<=desk.y,id+' overlaps the desk')
  }
  await click('free')
  assert.equal(await page.locator('#desk').isVisible(),false)
  await click('back')
  assert.equal(await page.locator('#desk').isVisible(),true)
  assert.deepEqual(errors,[])
  console.log('Offline browser checks passed')
} finally {
  await browser.close()
}
