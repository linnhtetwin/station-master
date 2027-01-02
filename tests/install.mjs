// Installing, offline play and updates, from a local copy of the website.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const types={html:'text/html',js:'text/javascript',png:'image/png',jpg:'image/jpeg',ico:'image/x-icon',webmanifest:'application/manifest+json'}
let release=''
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname,file=path==='/'?'/index.html':path
  try{
    let body=await readFile('dist'+file)
    // Stands in for uploading a newer build.
    if(release&&file==='/index.html')body=body.toString().replace('<title>','<title>'+release)
    if(release&&file==='/sw.js')body=body.toString().replace("pine-valley-'+version","pine-valley-"+release+"'+version")
    res.setHeader('Content-Type',types[file.split('.').pop()])
    res.end(body)
  }catch{res.statusCode=404;res.end()}
})
await new Promise(r=>server.listen(0,r))
const url='http://localhost:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const open=async options=>{
  const context=await browser.newContext({viewport:{width:390,height:844},...options}),page=await context.newPage()
  page.errors=[]
  page.on('pageerror',e=>page.errors.push(e))
  await page.goto(url)
  await page.waitForSelector('#loading',{state:'detached',timeout:60000})
  return {context,page}
}
try{
  await Promise.all([android(),iphone()])
  console.log('Install button, offline play and updates passed')
}finally{await browser.close();server.close()}

async function android(){
  const {context,page}=await open()
  const cdp=await context.newCDPSession(page)
  const manifest=await cdp.send('Page.getAppManifest')
  assert.deepEqual(manifest.errors,[])
  const details=JSON.parse(manifest.data)
  for(const {src,sizes} of [...details.icons,...details.screenshots]){
    const size=await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();return i.naturalWidth+'x'+i.naturalHeight},src)
    assert.equal(size,sizes,src)
  }
  const problems=(await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map(e=>e.errorId)
  assert.deepEqual(problems.filter(e=>e!=='in-incognito'),[])
  // The button follows the browser's own offer.
  await page.evaluate(()=>{
    const e=new Event('beforeinstallprompt',{cancelable:true})
    e.prompt=async()=>{window.asked=true}
    e.userChoice=Promise.resolve({outcome:'accepted'})
    dispatchEvent(e)
  })
  await page.click('#install')
  assert.equal(await page.evaluate(()=>window.asked),true)
  await page.waitForSelector('#install',{state:'hidden'})
  await page.evaluate(()=>dispatchEvent(new Event('appinstalled')))
  assert.equal(await page.innerText('#notice'),'Station Master is installed')
  // Once saved, it opens and plays with no connection.
  await page.evaluate(()=>navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.goto(url+'?from=home')
  await page.waitForSelector('#loading',{state:'detached',timeout:60000})
  await page.click('#play')
  assert.equal(await page.isVisible('#desk'),true)
  await context.setOffline(false)
  // A new upload arrives when the player comes back to the game, but leaves a shift alone.
  const turn=page.locator('dialog .secondary')
  if(await turn.count())await turn.click()
  await page.locator('#desk .choice').first().click()
  const comeBack=()=>page.evaluate(()=>{window.same=true;document.dispatchEvent(new Event('visibilitychange'))})
  release='New '
  await comeBack()
  const fresh=()=>page.evaluate(async()=>{const k=await caches.keys();return k.length===1&&k[0].includes('New')})
  for(let i=0;i<100&&!await fresh();i++)await page.waitForTimeout(200)
  assert.equal(await fresh(),true)
  await page.waitForTimeout(1000)
  assert.equal(await page.evaluate(()=>window.same),true)
  // The shift also waits safely behind the title screen.
  await page.click('#settings')
  await page.getByRole('button',{name:'Title screen'}).click()
  await page.waitForTimeout(1000)
  assert.equal(await page.evaluate(()=>window.same),true)
  assert.doesNotMatch(await page.title(),/^New /)
  await page.reload()
  await page.waitForSelector('#loading',{state:'detached',timeout:60000})
  assert.match(await page.title(),/^New /)
  // With no shift waiting, the title screen shows a newer version by itself, once.
  await page.evaluate(()=>navigator.serviceWorker.ready)
  release='Newer '
  await comeBack()
  await page.waitForFunction(()=>document.title.startsWith('Newer ')&&!document.getElementById('loading'),null,{timeout:60000})
  await page.evaluate(()=>{window.same=true})
  await page.waitForTimeout(1500)
  assert.equal(await page.evaluate(()=>window.same),true)
  assert.deepEqual(page.errors,[])
}
async function iphone(){
  const {page}=await open({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',serviceWorkers:'block'})
  await page.click('#install')
  assert.match(await page.innerText('dialog'),/Add to Home Screen/)
  await page.screenshot({path:'.checks/install-iphone.png'}).catch(()=>{})
  await page.locator('dialog .primary').click()
  assert.deepEqual(page.errors,[])
}
