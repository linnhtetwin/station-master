// Draws the tab icons and the picture shown when the game's link is shared.
// Run it after a build, then build again to copy the pictures into dist.
import {chromium} from 'playwright-core'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
const svg=await readFile('src/favicon.svg','utf8')
await mkdir('public',{recursive:true})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  await Promise.all([icons(),card(),phone()])
}finally{await browser.close()}

async function icons(){
  const page=await browser.newPage()
  const draw=async(size,art)=>{
    await page.setViewportSize({width:size,height:size})
    await page.setContent('<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>'+art)
    return page.screenshot({omitBackground:true})
  }
  // Phones round the corners themselves, so their icon fills the square.
  await writeFile('public/apple-touch-icon.png',await draw(180,svg.replace('rx="14"','rx="0"')))
  await writeFile('public/icon-192.png',await draw(192,svg))
  await writeFile('public/icon-512.png',await draw(512,svg))
  // Android cuts its own shape, so the train keeps clear of the edges.
  await writeFile('public/icon-maskable.png',await draw(512,svg.replace('viewBox="0 0 64 64"','viewBox="-8 -8 80 80" style="background:#ffce47"')))
  const sizes=[16,32,48],images=[]
  for(const size of sizes)images.push(await draw(size,svg))
  const head=Buffer.alloc(6+16*sizes.length)
  head.writeUInt16LE(1,2)
  head.writeUInt16LE(sizes.length,4)
  let offset=head.length
  sizes.forEach((size,i)=>{
    const at=6+16*i
    head[at]=head[at+1]=size
    head.writeUInt16LE(1,at+4)
    head.writeUInt16LE(32,at+6)
    head.writeUInt32LE(images[i].length,at+8)
    head.writeUInt32LE(offset,at+12)
    offset+=images[i].length
  })
  await writeFile('public/favicon.ico',Buffer.concat([head,...images]))
}

// The title screen, shown by phones when they offer to install the game.
async function phone(){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2})
  await page.addInitScript(()=>localStorage.setItem('pine-valley-sky','clear'))
  await page.goto(new URL('../Station Master.html',import.meta.url).href)
  await page.waitForSelector('#loading',{state:'detached'})
  await page.waitForTimeout(1500)
  await page.screenshot({path:'public/phone.jpg',type:'jpeg',quality:85})
}

// A real moment from platform 2, with the desk hidden and the title on top.
async function card(){
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  await page.addInitScript(()=>localStorage.setItem('pine-valley-sky','clear'))
  await page.goto(new URL('../Station Master.html',import.meta.url).href)
  await page.waitForSelector('#loading',{state:'detached'})
  await page.addStyleTag({content:`
    main>:not(#valley,#share){display:none!important}
    #share{position:absolute;left:44px;bottom:44px;padding:20px 38px 24px 26px;gap:24px;border-width:4px;border-radius:32px}
    #share svg{width:116px;height:116px}
    #share h1{font-size:76px;letter-spacing:-1.5px}
    #share p{margin:10px 0 0;font-size:29px;line-height:1.1}`})
  await page.evaluate(()=>{
    const el=document.createElement('div')
    el.id='share'
    el.className='panel'
    el.innerHTML=document.getElementById('logo').innerHTML+'<div><h1>Station Master</h1><p>Run a busy little railway station</p></div>'
    document.querySelector('main').append(el)
    document.getElementById('play').click()
    dispatchEvent(new Event('resize'))
    document.querySelectorAll('#cams button')[2].click()
  })
  for(const key of ['2','3','a'])await page.keyboard.press(key)
  await page.waitForFunction(()=>/Boarding [2-9]/.test(document.getElementById('bays').textContent),null,{timeout:60000})
  // JPEG keeps the card small enough for chat apps that skip large pictures.
  await page.screenshot({path:'public/share.jpg',type:'jpeg',quality:88})
}
