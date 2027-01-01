import './game.css'
import {Railway,stationZ,stations,signs,position,points,shortcut,advanceX,trains} from './railway.js'
import {World} from './world.js'
import {icon} from './icons.js'
import {Sound,voice} from './sound.js'
import {Editor} from './editor.js'

const $=id=>document.getElementById(id)
const dialog=document.querySelector('dialog')
const canvas=$('valley')
let editor
let world,game,paused=false,building=false,speed=1,dirty=true,noticeTimer,animationTime=0
const symbol=i=>'<span class="symbol '+signs[i]+'"></span>'
const audio=new Sound()
const tone=(...args)=>audio.tone(...args)
for(const type of ['pointerdown','pointerup','keydown'])document.addEventListener(type,()=>audio.wake(),true)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)audio.ctx?.suspend()
  else audio.wake()
})
// The first train under way in the valley, for its engine sound.
function valleyTrain(){
  const t=game.active.find(t=>t.released&&!t.done&&!t.remove)
  return t&&{kind:voice(trains[t.model][0]),moving:true,level:.4,rate:t.speed/2.65}
}
function showMusic(){
  const btn=$('music')
  btn.innerHTML=icon(audio.music?'music':'silent')
  btn.title=audio.music?'Turn music off (M)':'Turn music on (M)'
  btn.setAttribute('aria-pressed',audio.music)
}
function notice(msg){
  clearTimeout(noticeTimer)
  $('notice').textContent=msg
  noticeTimer=setTimeout(()=>$('notice').textContent='',2400)
}
function events(type,t){
  dirty=true
  switch(type){
    case 'signal':tone(480,.13,game.lights[t]?740:220);break
    case 'flip':tone(310,.08,130);break
    case 'release':tone(590,.36,685);audio.horn(voice(trains[t.model][0]),.5);break
    case 'delivered':tone(930,.48,1270);notice(stations[t.target]+'  •  Delivered!');break
    case 'crash':tone(190,.64,45);notice('Collision!  Let one train clear the junction.');break
    case 'wrong':tone(320,.44,125);notice('Wrong station  •  Needed '+stations[t.target]);break
    case 'late':tone(250,.43,105);notice('Delay  •  Train waited too long');break
  }
}
function marker(cls,html,title,action){
  const m=document.createElement(action?'button':'div')
  m.className='marker '+cls
  m.innerHTML=html
  if(title){m.title=title;m.setAttribute('aria-label',title)}
  if(action)m.onclick=()=>{action();dirty=true}
  $('markers').append(m)
  return m
}
function setTitle(el,s){el.title=s;el.setAttribute('aria-label',s)}
const labels=stations.map((n,i)=>marker('label d'+i,symbol(i)+n))
const lanes=['Upper','Lower']
const lights=lanes.map((name,i)=>marker('signal','<i></i><i></i><span></span>',name+' signal',()=>{
  game.signal(i)
}))
const forks=Array.from({length:4},(_,i)=>marker('switch',icon('arrow'),'Switch '+(i+1),()=>game.flip(i)))
const sites=lanes.map((name,i)=>marker('build-site','',name+' bypass',()=>{
  if(!game.build(i)){notice('Wait for the train to clear this bypass');return}
  tone(220,.19,560)
  notice(game.built[i]?'Bypass built to '+stations[i*2]:'Bypass removed')
}))
const badges=new Map()
function hud(){
  $('count').textContent=game.delivered
  $('target').textContent='/ '+game.goal
  $('day').innerHTML=icon('sun')+'Day '+game.day
  $('hearts').innerHTML=Array.from({length:3},(_,i)=>'<span class="'+(i>=game.lives?'lost':'')+'">'+icon('heart')+'</span>').join('')
  $('hearts').setAttribute('aria-label',game.lives+' lives')
  $('pause').innerHTML=icon(paused||building?'play':'pause')
  setTitle($('pause'),paused||building?'Resume (Space)':'Pause (Space)')
  $('speed').textContent=speed+'×'
  $('sound').innerHTML=icon(audio.on?'sound':'muted')
  $('dispatch').classList.toggle('selected',!building)
  $('build').classList.toggle('selected',building)
  $('tip').innerHTML=building?icon('build')+'Choose a bypass, then select Dispatch':paused?icon('pause')+'Paused • Press Space to resume':!game.started?icon('bulb')+'Tap a red signal to dispatch a train':game.elapsed<9?icon('bulb')+'Use the yellow arrows to match each symbol':''
  labels.forEach((el,i)=>{
    if(world.portrait)world.place(el,15.3,stationZ[i]-1.5,1.3,-5)
    else world.place(el,12.1,stationZ[i]-2,2.48,-7)
  })
  lights.forEach((el,i)=>{
    const green=game.lights[i]||game.clearing[i]>0
    el.classList.toggle('go',green)
    el.style.display=building?'none':''
    setTitle(el,lanes[i]+' signal • '+(green?'Green':'Red')+' ('+(i+1)+')')
    if(world.portrait)world.place(el,-8,i?5.52:-5.52,0,-23)
    else world.place(el,i?-6.22:-6.8,i?4.42:-4.12,0,-32)
  })
  forks.forEach((el,i)=>{
    const side=i-2, active=game.switches[i]
    el.style.display=building || i>1&&!game.built[side]?'none':''
    const deg=i===0?(active?-45:0):i===1?(active?45:0):active?(side?20:-20):(side?-45:45)
    el.firstChild.style.rotate=(deg-(world.portrait?90:0))+'deg'
    const route=i===0?(active?'Maple':'Main line'):i===1?(active?'Sunhill':'Lakeside'):active?stations[side*2]:'Main line'
    setTitle(el,'Switch '+(i+1)+' • '+route+' ('+['A','S','Q','W'][i]+')')
    world.place(el,i<2?points[i]:-7.58,i<2?0:shortcut(side,-7.58))
  })
  sites.forEach((el,i)=>{
    el.style.display=building?'':'none'
    el.innerHTML=icon(game.built[i]?'minus':'plus')+stations[2*i]+' bypass'
    world.place(el,world.portrait?(i?-3:1.8):-1.55,shortcut(i,-1.55))
  })
}
function update(){
  if(dirty || world.dirty)hud()
  const mins=480+Math.floor(game.elapsed*2)
  $('time').textContent=String(Math.floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')
  for(const [t,b] of badges)if(t.done || !game.active.includes(t)){b.remove();badges.delete(t)}
  for(const el of lights)el.lastChild.textContent=''
  for(const t of game.active){
    if(t.done)continue
    if(!badges.has(t))badges.set(t,marker('badge d'+t.target,symbol(t.target),stations[t.target]))
    const x=advanceX(t,t.x,-1.12)
    world.place(badges.get(t),x,position(t,x),1.57,world.portrait?-12:-22)
    if(game.patience-t.wait<=10&&!t.released)lights[t.lane].lastChild.textContent=Math.ceil(game.patience-t.wait)+'s'
  }
  world.draw(game,animationTime)
  dirty=false
}
function start(day=1,built){
  game=new Railway(day,events,built)
  speed=1
  paused=building=false
  dirty=true
  badges.forEach(m=>m.remove())
  badges.clear()
  $('notice').textContent=''
  dialog.close()
  world.reset()
}
function modal(title,html,buttons,required=false){
  dialog.innerHTML='<h2 id="dialog-title">'+title+'</h2>'+html
  const add=(label,cls,fn)=>{
    const b=document.createElement('button')
    b.className=cls
    b.innerHTML=label
    b.onclick=fn
    dialog.append(b)
    return b
  }
  if(!required)setTitle(add(icon('close'),'close',()=>dialog.close()),'Close')
  dialog.oncancel=e=>{if(required)e.preventDefault()}
  for(const [text,action,secondary] of buttons)add(text,'wide '+(secondary?'secondary':'primary'),action||(()=>dialog.close()))
  dialog.showModal()
}
function help(){
  modal('How to play',
    '<p>Deliver '+game.goal+' trains to finish day '+game.day+'. Match the symbol over each engine to the one on its station.</p>'+
    '<p>Tap a signal to let one train pass. It resets to red. Allow the last car to clear the merge before releasing another train.</p>'+
    '<p>Tap yellow arrows to change the route before the engine reaches them. Build tracks adds optional bypasses to Maple and Sunhill.</p>'+
    '<p>A collision, a wrong station or a wait over '+game.patience+' seconds costs one heart. Time starts with your first green light.</p>'+
    '<p>Space pauses. 1 and 2 control signals. A and S switch the main line, Q and W the bypasses. Drag to pan and scroll to zoom.</p>',[['Got it']])
}
function schedule(){
  const queue=game.active.filter(t=>!t.done).concat(game.next.flatMap(id=>[game.order(id),game.order(id+2)])).sort((a,b)=>a.id-b.id)
  modal('Train schedule',queue.map(t=>'<div class="row d'+t.target+'">'+symbol(t.target)+'<span>'+lanes[t.lane]+' → '+stations[t.target]+'</span><small>'+(t.x===undefined?'Upcoming':t.released?'En route':t.x< -8.5?'Approaching':'Waiting')+'</small></div>').join(''),[['Back to map']])
}
function menu(){
  modal('Game menu','<p>Day '+game.day+' • '+game.delivered+' of '+game.goal+' delivered</p>',[
    ['Back to map'],['How to play',help,true],['Restart day',()=>modal('Restart day?','<p>Your deliveries for this day will reset.</p>',[['Restart',()=>start(game.day,game.built)],['Cancel',null,true]]),true]
  ])
}
function finish(){
  const win=game.end==='won'
  modal(win?'Day complete!':'Shift over','<p>You delivered '+game.delivered+' of '+game.goal+' trains on day '+game.day+'.</p><p>'+(win?'More trains are coming tomorrow. Your bypasses will stay in place.':'Watch the signals and leave room for the last car to pass.')+'</p>',[[win?'Start day '+(game.day+1):'Try again',()=>start(game.day+(win?1:0),game.built)]],true)
}
function controls(){
  for(const id of ['settings','plus','minus','center','flag'])$(id).innerHTML=icon(id)
  for(const id of ['dispatch','build','schedule','free'])$(id).insertAdjacentHTML('afterbegin',icon(id))
  $('logo').innerHTML=icon('loco')
  const setSpeed=n=>{speed=n;$('speed').textContent=speed+'×'}
  const close=()=>{dialog.close();$('notice').textContent=''}
  let lastSpeed
  editor=new Editor(world,{close,tone,audio,notice,modal,speed:setSpeed,back(){
    setSpeed(lastSpeed)
    canvas.style.cursor=''
    dirty=true
  }})
  $('free').onclick=()=>{lastSpeed=speed;editor.enter()}
  $('settings').onclick=()=>world.free?editor.menu():menu()
  $('help').onclick=()=>world.free?editor.help():help()
  $('schedule').onclick=schedule
  $('dispatch').onclick=()=>{building=false;paused=false;dirty=true}
  $('build').onclick=()=>{building=!building;dirty=true}
  $('pause').onclick=()=>{
    if(world.free)return editor.pause()
    paused=building?false:!paused;building=false;dirty=true
  }
  $('speed').onclick=()=>setSpeed(speed===1?2:speed===2?3:1)
  showMusic()
  $('music').onclick=()=>{
    notice(audio.toggleMusic()?'Music on':'Music off')
    showMusic()
  }
  $('sound').onclick=()=>{$('sound').innerHTML=icon(audio.toggle()?'sound':'muted');tone(660)}
  $('center').onclick=()=>world.reset()
  $('plus').onclick=()=>world.magnify(1.21)
  $('minus').onclick=()=>world.magnify(1/1.21)
  canvas.onwheel=e=>{e.preventDefault();world.magnify(Math.exp(-e.deltaY*.0012),e.clientX,e.clientY)}
  canvas.oncontextmenu=e=>{if(world.free)e.preventDefault()}
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId)
    if(world.free)editor.down(e)
  }
  canvas.onpointermove=e=>{
    if(!e.isPrimary)return
    if(world.free)editor.move(e)
    else if(canvas.hasPointerCapture(e.pointerId))world.pan(e.movementX,e.movementY)
  }
  canvas.onpointerup=e=>{if(world.free&&e.isPrimary)editor.up(e)}
  canvas.onpointercancel=()=>{if(world.free)editor.cancel()}
  canvas.onpointerleave=()=>{if(world.free){editor.hover=null;editor.guide()}}
  window.onresize=()=>world.resize()
  window.onkeydown=e=>{
    if(dialog.open || e.altKey || e.repeat)return
    if(e.key.toLowerCase()==='m'&&!e.ctrlKey&&!e.metaKey)return $('music').click()
    if(world.free)return editor.key(e)
    if(e.ctrlKey || e.metaKey)return
    const k=e.key.toLowerCase()
    if(k===' '){e.preventDefault();$('pause').click()}
    if(k==='escape')building?$('build').click():menu()
    if(k==='b')$('build').click()
    if(building)return
    if(['1','2'].includes(k))lights[Number(k)-1].click()
    const i=['a','s','q','w'].indexOf(k)
    if(i>=0 && (i<2 || game.built[i-2]))forks[i].click()
  }
}
async function init(){
  world=new World(canvas)
  await world.load()
  controls()
  start()
  let before=performance.now(),lastDraw=0
  function frame(now){
    const dt=Math.min((now-before)/1000,.2)
    before=now
    if(world.free){
      editor.draw(dialog.open||document.hidden?0:dt*speed)
      audio.update(dt,dialog.open?null:editor.listen(speed))
      requestAnimationFrame(frame)
      return
    }
    const animate=!paused && !building && !dialog.open && !document.hidden
    const running=animate && game.started
    if(animate)animationTime+=dt*(game.started?speed:1)
    if(running){
      let left=dt*speed
      while(left>0){
        game.tick(Math.min(1/60,left))
        left-=1/60
      }
      if(game.elapsed>=9 && game.elapsed-dt*speed<9)dirty=true
      if(game.end)finish()
    }
    audio.update(dt,running?valleyTrain():null)
    if(running || dirty || world.dirty || (animate && now-lastDraw>=65)){
      update()
      lastDraw=now
    }
    requestAnimationFrame(frame)
  }
  update()
  $('loading').remove()
  requestAnimationFrame(frame)
}
init().catch(e=>{console.error(e);$('loading').textContent='Could not load the railway. Enable WebGL and reload.'})
