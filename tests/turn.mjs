// The suggestion to turn a phone sideways appears only on phones held upright.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const phone={hasTouch:true,isMobile:true}
const load=async page=>{
  await page.goto(new URL('../Station Master.html',import.meta.url).href)
  await page.waitForSelector('#loading',{state:'detached',timeout:60000})
}
const open=async(width,height,options={})=>{
  const page=await (await browser.newContext({viewport:{width,height},...options})).newPage()
  page.on('pageerror',e=>{throw e})
  await load(page)
  return page
}
const shown=page=>page.locator('dialog .turn').isVisible()
try{
  const quiet=async(...args)=>{
    const page=await open(...args)
    await page.click('#play')
    assert.equal(await shown(page),false,args.slice(0,2).join('x'))
  }
  await Promise.all([
    quiet(844,390,phone),quiet(768,1024,phone),quiet(1366,768),quiet(500,900),
    (async()=>{
      const page=await open(390,844,phone)
      assert.equal(await shown(page),false)
      await page.click('#play')
      assert.equal(await shown(page),true)
      await page.screenshot({path:'.checks/turn.png'}).catch(()=>{})
      // Turning the phone closes it, and turning back does not bring it up again.
      await page.setViewportSize({width:844,height:390})
      await page.waitForSelector('dialog',{state:'hidden'})
      await page.screenshot({path:'.checks/turned.png'}).catch(()=>{})
      await page.setViewportSize({width:390,height:844})
      await page.waitForTimeout(300)
      assert.equal(await shown(page),false)
      // It may ask on the next visit, until the player chooses to stay upright.
      await load(page)
      await page.click('#build')
      assert.equal(await shown(page),true)
      await page.getByText('Keep playing upright').click()
      await load(page)
      await page.click('#play')
      assert.equal(await shown(page),false)
    })()
  ])
  console.log('Sideways suggestion passed')
}finally{await browser.close()}
