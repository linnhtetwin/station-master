import './game.css'
import {Station,places,platformZ,mainZ,platformEnd,home,length,lineZ,trainZ,advance,trains,freight} from './station.js'
import {World} from './world.js'
import {icon} from './icons.js'
import {Sound,voice} from './sound.js'
import {Editor} from './editor.js'

const $=id=>document.getElementById(id)
const dialog=document.querySelector('dialog')
const canvas=$('valley')
let editor
let world,game,paused=false,speed=1,dirty=true,noticeTimer,animationTime=0
const symbol=i=>'<span class="symbol '+places[i].sign+'"></span>'
const audio=new Sound()
const tone=(...args)=>audio.tone(...args)
for(const type of ['pointerdown','pointerup','keydown'])document.addEventListener(type,()=>audio.wake(),true)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)audio.ctx?.suspend()
  else audio.wake()
})
// The train moving nearest the platforms, for its engine sound.
function nearestTrain(){
  const t=game.active.filter(t=>t.speed>.05).sort((a,b)=>Math.abs(a.s)-Math.abs(b.s))[0]
  return t&&{kind:voice(trains[t.model][0]),moving:true,level:.42*Math.max(.25,1-Math.abs(t.s)/34),rate:t.speed/3.7}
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
  noticeTimer=setTimeout(()=>$('notice').textContent='',2600)
}
const name=t=>places[t.to].name
const kind=t=>freight(t.model)?'Goods':'Passenger'
const number=['one','two','three']
function events(type,t){
  dirty=true
  switch(type){
    case 'bell':audio.bell(t.dir>0?1:1.26);break
    case 'announce':
      audio.chime()
      audio.say(freight(t.model)?'Platform '+number[t.platform]+', stand clear for a goods train.':'The train to '+name(t)+' will arrive at platform '+number[t.platform]+'.')
      break
    case 'signal':tone(480,.13,740);break
    case 'arrive':tone(300,.25,210);break
    case 'ready':tone(780,.16,1040);break
    case 'depart':
      audio.whistle()
      setTimeout(()=>{if(!world.free)audio.horn(voice(trains[t.model][0]),.5)},650)
      notice(name(t)+' train away  •  '+(t.late?'Late':'On time'))
      break
    case 'late':tone(250,.43,105);notice('The '+name(t)+' train is running late');break
  }
}
function setTitle(el,s){if(el.title!==s){el.title=s;el.setAttribute('aria-label',s)}}
// Only touch the page when something has changed.
function put(el,html){if(el.shown!==html){el.shown=html;el.innerHTML=html}}
function element(tag,cls,html='',root=null){
  const el=document.createElement(tag)
  el.className=cls
  el.innerHTML=html
  root?.append(el)
  return el
}
function marker(cls,html,title,action){
  const m=element(action?'button':'div','marker '+cls,html,$('markers'))
  if(title)setTitle(m,title)
  if(action)m.onclick=action
  return m
}
function refuse(problem){
  if(!problem)return
  tone(190,.16,150)
  notice(problem)
}
const live=fn=>(...args)=>{
  if(paused){paused=false;$('notice').textContent=''}
  fn(...args)
  dirty=true
}
const announce=live((t,p)=>{if(t&&!game.announce(t,p)&&t.platform!==p)refuse('That train is already signalled in')})
const admit=live(dir=>refuse(game.admit(dir)))
const send=live(p=>refuse(game.send(p)))
const clock=seconds=>{
  const m=480+Math.floor(seconds/2)
  return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}

// --- The desk: timetable, signal diagram and departures ---
const sides=[{dir:1,name:'West',key:'A'},{dir:-1,name:'East',key:'D'}]
const sendKeys=['Z','X','C']
const rows=Array.from({length:4},()=>{
  const row=element('div','service','<time></time><div class="to"></div><div class="choices"></div>',$('services'))
  const el={row,time:row.children[0],to:row.children[1],choices:[0,1,2].map(p=>{
    const b=element('button','choice',p+1,row.children[2])
    b.onclick=()=>announce(el.train,p)
    return b
  })}
  return el
})
const levers=sides.map(({dir,name},i)=>{
  const b=$(i?'east':'west')
  b.innerHTML='<b>'+name+'</b><span class="lamp"><i></i><i></i></span><small></small>'
  b.onclick=()=>admit(dir)
  return b
})
const bays=platformZ.map((_,p)=>{
  const row=element('div','bay','<b class="plate">'+(p+1)+'</b><div class="info"><div class="to"></div><div class="meter"><i></i></div></div><button class="send"></button>',$('bays'))
  const button=row.querySelector('.send')
  button.innerHTML=icon('whistle')+'<span>Send</span>'
  button.onclick=()=>send(p)
  return {row,button,to:row.querySelector('.to'),meter:row.querySelector('.meter i')}
})
// The diagram uses the same geometry as the railway, squashed to fit.
const dx=x=>260+x*12.2,dy=z=>(z-platformZ[0])*13.64+24
const line=points=>'M'+points.map(([x,z])=>dx(x).toFixed(1)+' '+dy(z).toFixed(1)).join('L')
function path(dir,platform,from,to){
  return line(Array.from({length:19},(_,i)=>{
    const s=from+(to-from)*i/18
    return [dir*s,lineZ(mainZ[dir],platform,s)]
  }))
}
function diagram(){
  let d=''
  for(const dir of [1,-1])for(let p=0;p<3;p++)d+=path(dir,p,-21,21)
  const slab=(top,bottom)=>'<rect x="'+dx(-platformEnd)+'" y="'+top+'" width="'+(dx(platformEnd)-dx(-platformEnd))+'" height="'+(bottom-top)+'" rx="3"/>'
  const digit=(p,y)=>'<text x="'+dx(0)+'" y="'+y+'">'+(p+1)+'</text>'
  $('diagram').innerHTML='<path class="rails" d="'+d+'"/><g class="slabs">'+slab(1,12)+slab(66,102)+'</g><g class="digits">'+digit(0,10.500)+digit(1,80)+digit(2,99)+'</g>'+
    '<g id="routes"></g><g id="blocks"></g>'
}
diagram()
const blocks=new Map()
const svg=(tag,cls,root)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  el.setAttribute('class',cls)
  root.append(el)
  return el
}
function drawDiagram(){
  for(const [t,el] of blocks)if(!game.active.includes(t)){el.block.remove();el.route.remove();blocks.delete(t)}
  for(const t of game.active){
    if(!blocks.has(t))blocks.set(t,{route:svg('path','route',$('routes')),block:svg('path','block d'+t.to,$('blocks'))})
    const {route,block}=blocks.get(t)
    let s=t.s
    const points=[]
    for(let i=0;i<9;i++){
      if(i)s=advance(t,s,-length/8)
      if(Math.abs(s)<=21)points.push([t.dir*s,trainZ(t,s)])
    }
    block.setAttribute('d',points.length>1?line(points):'')
    const route_=t.locked?path(t.dir,t.route,t.phase==='leaving'?0:home,t.phase==='leaving'?21:3.9):''
    if(route.shown!==route_)route.setAttribute('d',route.shown=route_)
  }
}
function drawDesk(){
  const queue=game.waiting,tip=game.advice()
  rows.forEach((el,i)=>{
    const t=el.train=queue[i]
    el.row.classList.toggle('empty',!t)
    el.row.className='service'+(t?' d'+t.to:' empty')+(t&&tip?.train===t?' next':'')
    if(!t)return
    const waiting=t.phase==='approach'&&t.s>=home-.05
    put(el.time,clock(t.due))
    put(el.to,symbol(t.to)+'<div><b>'+name(t)+'</b><small>'+(waiting?'At the '+(t.dir>0?'west':'east')+' signal':t.phase==='approach'?'Approaching':kind(t)+' from '+(t.dir>0?'west':'east'))+'</small></div>')
    el.choices.forEach((b,p)=>{
      b.classList.toggle('chosen',t.platform===p)
      b.setAttribute('aria-pressed',t.platform===p)
      b.classList.toggle('taken',!!game.at(p))
      setTitle(b,'Platform '+(p+1)+' for the '+name(t)+' train at '+clock(t.due)+(game.at(p)?' (occupied now)':''))
    })
  })
  levers.forEach((b,i)=>{
    const {dir,key,name:side}=sides[i],t=game.next(dir)
    const green=game.trains.some(t=>t.dir===dir&&t.phase==='entering'&&t.locked),problem=game.refuseEntry(dir)
    b.className='lever '+(green?'go':!problem?'can':t?'held':'')
    put(b.lastChild,green?'Clear':!t?'No train':t.platform===undefined?'Platform?':!problem?'Let in to '+(t.platform+1):game.at(t.platform)?(t.platform+1)+' is full':'Points busy')
    setTitle(b,side+' signal ('+key+')'+(problem&&!green?' • '+problem:''))
    homes[i].classList.toggle('go',green)
    homes[i].classList.toggle('can',!problem)
    setTitle(homes[i],side+' signal ('+key+')')
  })
  bays.forEach((el,p)=>{
    const t=game.at(p),due=!t&&queue.find(t=>t.platform===p),ready=!game.refuseExit(p)
    el.row.className='bay'+(t?' d'+t.to:'')+(ready?' ready':'')+(t&&game.elapsed>t.leaves+2&&t.phase==='platform'?' overdue':'')
    const done=t?.phase==='platform'?game.progress(t):0
    const left=t&&Math.ceil((t.leaves+game.grace-game.elapsed)/2)
    const text=!t?(due?'Next: '+name(due)+' '+clock(due.due):'Platform free'):
      t.phase==='entering'?'Arriving':t.phase==='leaving'?'Departing':
      game.elapsed>t.leaves+2&&!t.late?'Late in '+left+' min':
      done<1?(t.count?'Boarding '+t.people.filter(p=>p.state==='in').length+' of '+t.count:'Loading goods'):
      ready?'Ready to leave':game.elapsed<t.leaves?'Leaves at '+clock(t.leaves):'Points busy'
    put(el.to,(t?symbol(t.to):'')+'<div>'+(t?'<b>'+name(t)+'</b>':'')+'<small>'+text+'</small></div>')
    el.meter.style.width=(t?.phase==='leaving'?1:done)*100+'%'
    el.button.disabled=!ready
    setTitle(el.button,'Send the train from platform '+(p+1)+' ('+sendKeys[p]+')')
    flags[p].style.display=ready?'':'none'
  })
  const hint=paused?icon('pause')+'Paused • Press Space to resume':!game.started?icon('bulb')+'Pick a platform for the first train on the timetable':
    game.day===1&&game.departed<2&&tip?icon('bulb')+(tip.act==='announce'?'Choose a platform for the '+name(tip.train)+' train':
      tip.act==='admit'?'Tap the '+(tip.dir>0?'west':'east')+' signal to let the train in':'Everyone is aboard. Tap Send to blow the whistle'):''
  put($('tip'),hint)
}

// --- Markers over the railway ---
const plates=platformZ.map((_,p)=>marker('plate',p+1))
const homes=sides.map(({dir,name})=>marker('signal','<i></i><i></i>',name+' signal',()=>admit(dir)))
const flags=platformZ.map((_,p)=>marker('whistle',icon('whistle'),'Send the train from platform '+(p+1),()=>send(p)))
const badges=new Map()
const cams=[null,0,1,2].map(p=>{
  const b=element('button','',p===null?icon('flag')+'<span>Above</span>':p+1,$('cams'))
  setTitle(b,p===null?'View from above (V)':'View from platform '+(p+1)+' (V)')
  b.onclick=()=>look(p)
  return b
})
function look(p){
  if(p!==null&&!world.stand)notice('Drag to look around  •  Scroll to look closer')
  world.visit(p)
  showView()
}
function showView(){
  const at=world.stand?world.stand.platform+1:0
  cams.forEach((b,i)=>{b.classList.toggle('selected',i===at);b.setAttribute('aria-pressed',i===at)})
  document.body.classList.toggle('standing',at>0)
}
function hud(){
  // Aim before placing markers, so they match the picture being drawn.
  world.standing?.aim(world.w,world.h-world.inset)
  put($('count'),String(game.departed))
  put($('target'),'/ '+game.goal)
  put($('day'),icon('sun')+'Day '+game.day)
  put($('hearts'),Array.from({length:3},(_,i)=>'<span class="'+(i>=game.lives?'lost':'')+'">'+icon('heart')+'</span>').join(''))
  $('hearts').setAttribute('aria-label',game.lives+' lives')
  put($('pause'),icon(paused?'play':'pause'))
  setTitle($('pause'),paused?'Resume (Space)':'Pause (Space)')
  $('speed').textContent=speed+'×'
  $('sound').innerHTML=icon(audio.on?'sound':'muted')
  plates.forEach((el,p)=>world.place(el,-platformEnd+.5,[-5.5,.35,1.65][p],.5))
  homes.forEach((el,i)=>world.place(el,sides[i].dir*(home+.4),i?-3.1:2.9,0,i?-28:-4))
}
function update(){
  if(dirty||world.dirty)hud()
  drawDesk()
  drawDiagram()
  put($('time'),clock(game.elapsed))
  for(const [t,b] of badges)if(t.phase==='leaving'||!game.active.includes(t)){b.remove();badges.delete(t)}
  for(const t of game.active){
    if(t.phase==='leaving')continue
    if(!badges.has(t))badges.set(t,marker('badge d'+t.to,symbol(t.to),name(t)))
    const s=advance(t,t.s,-1.12)
    world.place(badges.get(t),t.dir*s,trainZ(t,s),1.57,-22)
  }
  flags.forEach((el,p)=>{
    const t=el.style.display!=='none'&&game.at(p)
    if(t)world.place(el,t.dir*(t.s-3.1),platformZ[p],1.57,-24)
  })
  world.draw(game,animationTime)
  dirty=false
}
function start(day=1){
  game=new Station(day,events)
  speed=1
  paused=false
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
    '<p>You are the stationmaster of Pine Valley. See '+game.goal+' trains through the station to finish day '+game.day+'.</p>'+
    '<ol><li><b>Announce.</b> Pick a platform on the timetable. Passengers walk there, so tell them early.</li>'+
    '<li><b>Signal in.</b> Tap the west or east signal when the platform is free.</li>'+
    '<li><b>Send off.</b> When everyone is aboard and it is time to leave, tap Send.</li></ol>'+
    '<p>Platform 1 is beside the building. Platforms 2 and 3 are over the footbridge, so boarding there takes longer. Two trains can use the points together when their paths do not cross.</p>'+
    '<p>A train that leaves more than '+Math.round(game.grace/2)+' minutes late costs a heart. The clock starts with your first announcement.</p>'+
    '<p>Keys: 1, 2 and 3 pick a platform for the next train. A and D are the signals. Z, X and C send trains. V changes the view. Space pauses.</p>',[['Got it']])
}
function timetable(){
  const state=t=>t.phase==='scheduled'?'Due '+clock(t.due):t.phase==='approach'?'Approaching':t.phase==='entering'?'Arriving':t.phase==='platform'?'At platform '+(t.route+1):t.late?'Left late':'Left on time'
  modal('Timetable',game.trains.map(t=>'<div class="row d'+t.to+'">'+symbol(t.to)+'<span>'+clock(t.leaves)+'  '+name(t)+'</span><small>'+state(t)+'</small></div>').join(''),[['Back to the station']])
}
function menu(){
  modal('Game menu','<p>Day '+game.day+' • '+game.departed+' of '+game.goal+' trains sent</p>',[
    ['Back to the station'],['How to play',help,true],['Restart day',()=>modal('Restart day?','<p>Your departures for this day will reset.</p>',[['Restart',()=>start(game.day)],['Cancel',null,true]]),true]
  ])
}
function finish(){
  const win=game.end==='won'
  modal(win?'Day complete!':'Station closed early','<p>'+(win?'All '+game.goal+' trains are away. '+game.punctual+' left on time.':'You sent '+game.departed+' of '+game.goal+' trains before three ran late.')+'</p><p>'+(win?'Tomorrow is busier, with less time between trains.':'Announce platforms early, and keep one free for the next arrival.')+'</p>',[[win?'Start day '+(game.day+1):'Try again',()=>start(game.day+(win?1:0))]],true)
}
function controls(){
  for(const id of ['settings','plus','minus','center','flag'])$(id).innerHTML=icon(id)
  for(const id of ['schedule','free'])$(id).insertAdjacentHTML('afterbegin',icon(id))
  $('logo').innerHTML=icon('loco')
  const setSpeed=n=>{speed=n;$('speed').textContent=speed+'×'}
  const close=()=>{dialog.close();$('notice').textContent=''}
  let lastSpeed
  editor=new Editor(world,{close,tone,audio,notice,modal,speed:setSpeed,back(){
    setSpeed(lastSpeed)
    canvas.style.cursor=''
    dirty=true
  }})
  $('free').onclick=()=>{lastSpeed=speed;audio.hush();editor.enter()}
  $('settings').onclick=()=>world.free?editor.menu():menu()
  $('help').onclick=()=>world.free?editor.help():help()
  $('schedule').onclick=timetable
  $('pause').onclick=()=>{
    if(world.free)return editor.pause()
    paused=!paused
    dirty=true
  }
  $('speed').onclick=()=>setSpeed(speed===1?2:speed===2?3:1)
  showView()
  showMusic()
  $('music').onclick=()=>{
    notice(audio.toggleMusic()?'Music on':'Music off')
    showMusic()
  }
  $('sound').onclick=()=>{$('sound').innerHTML=icon(audio.toggle()?'sound':'muted');if(!audio.on)audio.hush();tone(660)}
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
    if(k==='escape')world.stand?look(null):menu()
    if(k==='v')look([0,1,2,null][world.stand?world.stand.platform+1:0])
    if(['1','2','3'].includes(k))announce(game.waiting.find(t=>t.platform===undefined),Number(k)-1)
    const side=['a','d'].indexOf(k),bay=['z','x','c'].indexOf(k)
    if(side>=0)admit(sides[side].dir)
    if(bay>=0)send(bay)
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
    const animate=!paused && !dialog.open && !document.hidden
    const running=animate && game.started
    if(animate)animationTime+=dt*(game.started?speed:1)
    if(running){
      let left=dt*speed
      while(left>0){
        game.tick(Math.min(1/60,left))
        left-=1/60
      }
      if(game.end)finish()
    }
    audio.update(dt,running?nearestTrain():null)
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
