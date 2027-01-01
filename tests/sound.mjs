import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const source=await readFile(new URL('../src/sound.js',import.meta.url),'utf8')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e))
  // Listen to everything the game sends to the speakers.
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(to,...rest){
      if(to===this.context.destination&&!window.meter&&!(this.context instanceof OfflineAudioContext)){
        window.meter=this.context.createAnalyser()
        window.meter.fftSize=16384
        connect.call(this,window.meter)
      }
      return connect.call(this,to,...rest)
    }
    window.loudness=()=>{
      if(!window.meter)return 0
      const data=new Float32Array(16384)
      window.meter.getFloatTimeDomainData(data)
      return Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length)
    }
  })
  await page.goto(new URL('../Station Master.html',import.meta.url).href)
  await page.waitForSelector('#loading',{state:'hidden',timeout:60000})
  const mixes=await page.evaluate(async code=>{
    const {Sound}=await import(URL.createObjectURL(new Blob([code],{type:'text/javascript'})))
    const render=async(music,focus,horn)=>{
      const ctx=new OfflineAudioContext(1,44100*7,44100),sound=new Sound()
      sound.music=music
      Object.defineProperty(ctx,'state',{value:'running'})
      sound.wake(ctx)
      if(horn)sound.horn(horn)
      for(let i=1;i<136;i++)ctx.suspend(i*.05).then(()=>{sound.update(.05,focus);ctx.resume()})
      const data=(await ctx.startRendering()).getChannelData(0).slice(horn?0:44100*3,horn?66150:undefined)
      return {rms:Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length),peak:data.reduce((m,v)=>Math.max(m,Math.abs(v)),0)}
    }
    const kinds=['steam','diesel','electric','tram']
    const jobs={music:[true,null],silence:[false,null]}
    for(const kind of kinds){
      jobs[kind]=[false,{kind,moving:true,level:1,rate:1}]
      jobs[kind+' horn']=[false,null,kind]
    }
    jobs['electric standing']=[false,{kind:'electric',moving:false,level:1,rate:1}]
    jobs.everything=[true,{kind:'steam',moving:true,level:1,rate:3},'steam']
    return Object.fromEntries(await Promise.all(Object.entries(jobs).map(async([name,job])=>[name,await render(...job)])))
  },source)
  console.table(mixes)
  for(const [name,{rms,peak}] of Object.entries(mixes)){
    if(name==='silence'||name==='electric standing')assert.ok(rms<1e-6)
    else assert.ok(rms>.006,name+' is too quiet')
    assert.ok(peak<.99,name+' clips')
  }
  for(const kind of ['steam','diesel','electric','tram']){
    assert.ok(mixes.music.rms<mixes[kind].rms*.8,'music should stay behind the '+kind+' engine')
  }
  // The real game: music after the first click, a train on top, and a working mute.
  const loud=()=>page.evaluate(()=>loudness())
  await page.click('#build')
  await page.waitForTimeout(2500)
  const music=await loud()
  await page.click('#layouts')
  await page.getByText('Try an example').click()
  await page.click('#tool-run')
  await page.keyboard.press('c')
  await page.waitForTimeout(1800)
  const riding=await loud()
  await page.click('#sound')
  await page.waitForTimeout(900)
  const muted=await loud()
  await page.click('#sound')
  // With the music off, the trains are still heard and a stopped railway is silent.
  await page.click('#music')
  await page.waitForTimeout(2200)
  const trainOnly=await loud()
  await page.click('#tool-run')
  await page.waitForTimeout(2500)
  const stopped=await loud()
  console.log({music,riding,muted,trainOnly,stopped})
  assert.ok(trainOnly>.006&&stopped<.0005)
  assert.equal(await page.getAttribute('#music','aria-pressed'),'false')
  await page.reload()
  await page.waitForSelector('#loading',{state:'hidden',timeout:60000})
  assert.equal(await page.getAttribute('#music','aria-pressed'),'false')
  await page.keyboard.press('m')
  assert.equal(await page.getAttribute('#music','aria-pressed'),'true')
  assert.ok(music>.002&&riding>.006&&muted<.0005)
  assert.deepEqual(errors,[])
  console.log('Music, engine sounds, horns and mute passed')
}finally{await browser.close()}
