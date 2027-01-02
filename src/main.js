import './game.css'
import {Station,places,platformZ,mainZ,platformEnd,home,length,lineZ,trainZ,advance,trains,freight} from './station.js'
import {World} from './world.js'
import {icon} from './icons.js'
import {put,setTitle,element} from './dom.js'
import {Sound,voice} from './sound.js'
import {Editor} from './editor.js'
import {savedDay,saveDay} from './progress.js'
import {way,watch,ask,keepOffline,updated,lookForUpdate} from './install.js'
import {upright,shouldTurn,stayUpright} from './turn.js'
import {master,sensible} from './autopilot.js'
import {atmosphere,skies,savedSky,saveSky} from './weather.js'

const $=id=>document.getElementById(id)
const dialog=document.querySelector('dialog')
const canvas=$('valley')
let editor
let world,game,paused=false,speed=1,dirty=true,noticeTimer,animationTime=0
let sky=savedSky()
// The title screen, its self-running station, and the shift waiting behind it.
let titled=false,autopilot,held=null
const clock=seconds=>game.time(seconds)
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
function notice(msg,length=2600){
  clearTimeout(noticeTimer)
  $('notice').textContent=msg
  noticeTimer=setTimeout(()=>$('notice').textContent='',length)
}
const name=t=>places[t.to].name
const kind=t=>t.express?'Express':freight(t.model)?'Goods':'Passenger'
const blocked={ducks:'Ducks on the line',repairs:'Track repairs'}
const number=['one','two','three']
function events(type,t){
  dirty=true
  switch(type){
    case 'bell':audio.bell(t.dir>0?1:1.26);break
    case 'announce':
      audio.chime()
      audio.say(t.express?'Platform '+number[t.platform]+', please stand back. The express to '+name(t)+' does not stop here.':freight(t.model)?'Platform '+number[t.platform]+', stand clear for a goods train.':'The train to '+name(t)+' will arrive at platform '+number[t.platform]+'.')
      break
    case 'signal':tone(480,.13,740);break
    case 'arrive':tone(300,.25,210);break
    case 'ready':tone(780,.16,1040);break
    case 'depart':
      if(!t.express)audio.whistle()
      setTimeout(()=>{if(!world.free&&!titled)audio.horn(voice(trains[t.model][0]),t.express?.8:.5)},t.express?0:650)
      notice(name(t)+(t.express?' express is through':' train away')+'  •  '+(t.late?'Late':'On time'))
      break
    case 'closed':
      if(t.reason==='ducks')audio.quack()
      else tone(330,.3,220)
      notice(blocked[t.reason]+'!  Platform '+(t.platform+1)+' is closed for a while',4200)
      if(game.waiting.some(t=>t.moved))audio.say('Platform '+number[t.platform]+' is closed. Please listen for a new platform.')
      break
    case 'opened':tone(520,.16,780);notice('Platform '+(t.platform+1)+' is open again');break
    case 'delayed':tone(420,.2,330);notice('The '+name(t)+' train is running late. Now due '+clock(t.due),4200);break
    case 'late':tone(250,.43,105);notice('The '+name(t)+' train is running late');break
  }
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
const announce=live((t,p)=>{
  if(t&&game.shut(p))return refuse('Platform '+(p+1)+' is closed: '+blocked[game.closure.reason].toLowerCase())
  if(t&&!game.announce(t,p)&&t.platform!==p)refuse('That train is already signalled in')
})
const admit=live(dir=>refuse(game.admit(dir)))
const send=live(p=>refuse(game.send(p)))

// --- The desk: timetable, signal diagram and departures ---
const sides=[{dir:1,name:'West',key:'A'},{dir:-1,name:'East',key:'D'}]
const sideOf=t=>sides[t.dir>0?0:1]
// The arrow points the way the train travels, so it always leads in from its own side.
const from=t=>'<em class="from">'+(t.dir>0?'W<span>est</span>'+icon('arrow'):icon('arrow')+'E<span>ast</span>')+'</em>'
const sendKeys=['Z','X','C','V']
const rows=Array.from({length:4},()=>{
  const row=element('div','service','<time></time><div class="to"></div><div class="choices"></div>',$('services'))
  const el={row,time:row.children[0],to:row.children[1],choices:platformZ.map((_,p)=>{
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
const dx=x=>260+x*11.4,dy=z=>(z-platformZ[0])*9.5+20
const line=points=>'M'+points.map(([x,z])=>dx(x).toFixed(1)+' '+dy(z).toFixed(1)).join('L')
function path(dir,platform,from,to){
  return line(Array.from({length:19},(_,i)=>{
    const s=from+(to-from)*i/18
    return [dir*s,lineZ(mainZ[dir],platform,s)]
  }))
}
function diagram(){
  let d=''
  for(const dir of [1,-1])platformZ.forEach((_,p)=>{d+=path(dir,p,-22.5,22.5)})
  const slab=(top,bottom)=>'<rect x="'+dx(-platformEnd)+'" y="'+top+'" width="'+(dx(platformEnd)-dx(-platformEnd))+'" height="'+(bottom-top)+'" rx="3"/>'
  const digit=(p,y)=>'<text x="'+dx(0)+'" y="'+y+'">'+(p+1)+'</text>'
  $('diagram').innerHTML='<path class="rails" d="'+d+'"/><g class="slabs">'+slab(1,13)+slab(47,76)+slab(111,123)+'</g><g class="digits">'+platformZ.map((_,p)=>digit(p,[11.5,59,73.5,121.5][p])).join('')+'</g>'+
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
      if(Math.abs(s)<=22.5)points.push([t.dir*s,trainZ(t,s)])
    }
    block.setAttribute('d',points.length>1?line(points):'')
    const route_=t.locked?path(t.dir,t.route,t.phase==='leaving'?0:home,t.phase==='leaving'||t.express?22.5:3.9):''
    if(route.shown!==route_)route.setAttribute('d',route.shown=route_)
  }
}
function drawDesk(){
  const queue=game.waiting,tip=game.advice()
  rows.forEach((el,i)=>{
    const t=el.train=queue[i]
    el.row.classList.toggle('empty',!t)
    el.row.className='service'+(t?' d'+t.to:' empty')+(t&&(tip?.train===t||t.moved)?' next':'')+(t?.express?' express':'')+(t?.delayed||t?.moved?' news':'')
    if(!t)return
    const waiting=t.phase==='approach'&&t.s>=home-.05
    put(el.time,clock(t.due))
    put(el.to,symbol(t.to)+'<div><b>'+name(t)+(t.express?icon('express'):'')+'</b><small>'+from(t)+(t.moved?'New platform?':waiting?'At the signal':t.phase==='approach'?'Approaching':t.delayed?'Running late':kind(t))+'</small></div>')
    el.choices.forEach((b,p)=>{
      b.classList.toggle('chosen',t.platform===p)
      b.setAttribute('aria-pressed',t.platform===p)
      b.classList.toggle('taken',!!game.at(p))
      b.classList.toggle('shut',game.shut(p))
      setTitle(b,'Platform '+(p+1)+' for the '+name(t)+' train at '+clock(t.due)+(game.shut(p)?' (closed)':game.at(p)?' (occupied now)':''))
    })
  })
  levers.forEach((b,i)=>{
    const {dir,key,name:side}=sides[i],t=game.next(dir)
    const green=game.trains.some(t=>t.dir===dir&&t.phase==='entering'&&t.locked),problem=game.refuseEntry(dir)
    b.className='lever '+(green?'go':!problem?'can':t?'held':'')
    put(b.lastChild,green?'Clear':!t?'No train':t.platform===undefined?'Platform?':!problem?'Let in to '+(t.platform+1):game.at(t.platform)?(t.platform+1)+' is full':t.express?'Needs clear run':'Points busy')
    setTitle(b,side+' signal ('+key+')'+(problem&&!green?' • '+problem:''))
    homes[i].classList.toggle('go',green)
    homes[i].classList.toggle('can',!problem)
    setTitle(homes[i],side+' signal ('+key+')')
  })
  bays.forEach((el,p)=>{
    const t=game.at(p),due=!t&&queue.find(t=>t.platform===p),ready=!game.refuseExit(p)
    const shut=game.shut(p)
    el.row.className='bay'+(shut?' shut':'')+(t?' d'+t.to:'')+(ready?' ready':'')+(t&&game.elapsed>t.leaves+2&&t.phase==='platform'?' overdue':'')
    const done=t?.phase==='platform'?game.progress(t):0
    const left=t&&Math.ceil((t.leaves+game.grace-game.elapsed)/2)
    const text=shut?'Opens in '+Math.ceil((game.closure.until-game.elapsed)/2)+' min':!t?(due?'Next: '+name(due)+' '+clock(due.due):'Platform free'):
      t.express?'Passing through':t.phase==='entering'?'Arriving':t.phase==='leaving'?'Departing':
      game.elapsed>t.leaves+2&&!t.late?'Late in '+left+' min':
      done<1?(t.count?'Boarding '+t.people.filter(p=>p.state==='in').length+' of '+t.count:'Loading goods'):
      ready?'Ready to leave':game.elapsed<t.leaves?'Leaves at '+clock(t.leaves):'Points busy'
    put(el.to,shut?icon(game.closure.reason)+'<div><b>'+blocked[game.closure.reason]+'</b><small>'+text+'</small></div>':(t?symbol(t.to):'')+'<div>'+(t?'<b>'+name(t)+'</b>':'')+'<small>'+text+'</small></div>')
    el.meter.style.width=(t?.phase==='leaving'?1:done)*100+'%'
    el.button.disabled=!ready
    setTitle(el.button,'Send the train from platform '+(p+1)+' ('+sendKeys[p]+')')
    flags[p].style.display=ready?'':'none'
  })
  const moved=queue.find(t=>t.moved)
  const hint=paused?icon('pause')+'Paused • Press Space to resume':!game.started?icon('bulb')+'Pick a platform for the first train on the timetable':
    moved?icon('bulb')+'Choose a new platform for the '+name(moved)+' train':
    game.day===1&&game.departed<2&&tip?icon('bulb')+(tip.act==='announce'?'Choose a platform for the '+name(tip.train)+' train':
      tip.act==='admit'?'Tap the '+(tip.dir>0?'west':'east')+' signal to let the train in':'Everyone is aboard. Tap Send to blow the whistle'):''
  put($('tip'),hint)
}

// --- Markers over the railway ---
const plates=platformZ.map((_,p)=>marker('plate',p+1))
const homes=sides.map(({dir,name})=>marker('signal','<i></i><i></i>',name+' signal',()=>admit(dir)))
const flags=platformZ.map((_,p)=>marker('whistle',icon('whistle'),'Send the train from platform '+(p+1),()=>send(p)))
const badges=new Map()
const cams=[null,...platformZ.keys()].map(p=>{
  const b=element('button','',p===null?icon('flag')+'<span>Above</span>':p+1,$('cams'))
  setTitle(b,p===null?'View from above (L)':'View from platform '+(p+1)+' (L)')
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
const closed=marker('closed','')
// A train on its way is announced at the edge of the picture it will come from.
let lowest=[0,0]
const alerts=sides.map(({name})=>marker('coming '+name.toLowerCase(),''))
function warn(){
  alerts.forEach((el,i)=>{
    const {dir,name:side}=sides[i]
    // Once the engine is in the picture it carries its own badge.
    const hidden=t=>{const [x]=world.spot(dir*t.s,0);return dir>0?x<60:x>world.w-60}
    const t=world.stand?null:game.coming(dir).find(hidden)
    el.style.display=t?'':'none'
    if(!t)return
    el.className='marker coming '+side.toLowerCase()+' d'+t.to+(t.phase==='approach'?' near':'')
    put(el,'<i>'+symbol(t.to)+'</i><div><b>'+name(t)+(t.express?icon('express'):'')+'</b><small>From '+side.toLowerCase()+'</small></div>'+icon('arrow'))
    const [,y]=world.spot(0,mainZ[dir])
    el.style.top=Math.round(Math.min(lowest[i],Math.max(120,y)))+'px'
  })
}
function hud(){
  // Aim before placing markers, so they match the picture being drawn.
  world.standing?.aim(world.w,world.h-world.inset)
  put($('count'),String(game.departed))
  put($('target'),'/ '+game.goal)
  put($('hearts'),Array.from({length:3},(_,i)=>'<span class="'+(i>=game.lives?'lost':'')+'">'+icon('heart')+'</span>').join(''))
  $('hearts').setAttribute('aria-label',game.lives+' lives')
  put($('pause'),icon(paused?'play':'pause'))
  setTitle($('pause'),paused?'Resume (Space)':'Pause (Space)')
  $('speed').textContent=speed+'×'
  $('sound').innerHTML=icon(audio.on?'sound':'muted')
  // The alerts stay above the buttons in the bottom corners.
  lowest=[$('help'),document.querySelector('.zoom')].map(el=>el.getBoundingClientRect().top-30)
  plates.forEach((el,p)=>world.place(el,-platformEnd+.5,[-5.5,.35,1.65,6.95][p],.5))
  homes.forEach((el,i)=>world.place(el,sides[i].dir*(home+.4),i?-2:4,0,i?-28:-4))
}
let deskTime=0
function update(){
  if(dirty||world.dirty)hud()
  // With light graphics the desk follows ten times a second, and at once after a tap.
  const now=performance.now()
  if(dirty||world.dirty||!world.quality.level||now-deskTime>=95){
    deskTime=now
    drawDesk()
    drawDiagram()
  }
  put($('time'),clock(game.elapsed))
  world.air=atmosphere(game,sky)
  put($('day'),icon(world.air.rain>.25?'rain':world.air.dark>.3?'moon':'sun')+'Day '+game.day)
  for(const [t,b] of badges)if(t.phase==='leaving'||!game.active.includes(t)){b.remove();badges.delete(t)}
  for(const t of game.active){
    if(t.phase==='leaving')continue
    if(!badges.has(t))badges.set(t,marker('badge d'+t.to,symbol(t.to),name(t)))
    badges.get(t).classList.toggle('docked',t.phase==='platform')
    const s=advance(t,t.s,-1.12)
    world.place(badges.get(t),t.dir*s,trainZ(t,s),1.57,-22)
  }
  const shut=game.closure
  closed.style.display=shut?'':'none'
  if(shut){
    put(closed,icon(shut.reason))
    world.place(closed,0,platformZ[shut.platform],1.1,-18)
  }
  warn()
  flags.forEach((el,p)=>{
    const t=el.style.display!=='none'&&game.at(p)
    if(t)world.place(el,t.dir*(t.s-3.1),platformZ[p],1.57,-24)
  })
  world.draw(game,animationTime)
  dirty=false
}
// Show a station from the beginning or from where it was left.
function open(next,pace=1){
  game=next
  speed=pace
  paused=false
  dirty=true
  badges.forEach(m=>m.remove())
  badges.clear()
  $('notice').textContent=''
  dialog.close()
  world.reset()
}
function start(day=1){
  held=null
  open(new Station(day,events))
}
function demo(){
  // Silent, and a little way into the shift so that trains are already about.
  const g=new Station(held?.game.day??savedDay())
  autopilot=master(g,sensible(g))
  open(g)
  for(let i=0;i<15*60;i++)step()
}
function step(dt=1/60){
  if(titled)autopilot()
  game.tick(dt)
}
function showHome(){
  if(game)held={game,speed}
  titled=world.home=true
  document.body.classList.add('home')
  const day=held?.game.day??savedDay()
  $('play').innerHTML=icon('play')+(held||day>1?'Continue day '+day:'Play')
  world.visit(null)
  showView()
  demo()
  lookForUpdate()
}
function play(){
  titled=world.home=false
  document.body.classList.remove('home')
  if(held)open(held.game,held.speed)
  else start(savedDay())
  held=null
  suggestTurn()
}
// The game waits behind this, and turning the phone is enough to close it.
function suggestTurn(){
  if(!shouldTurn())return
  modal('Turn your phone','<div class="turn">'+icon('phone')+'</div><p>Hold it sideways to see the whole railway. If the screen does not turn, switch off rotation lock on your phone.</p>',
    [['Keep playing upright',()=>{stayUpright();dialog.close()},true]])
}
upright.addEventListener('change',()=>{if(!upright.matches&&dialog.open&&dialog.querySelector('.turn'))dialog.close()})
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
    '<ol><li><b>Announce.</b> Pick a platform on the timetable. Passengers walk there, so tell them early. The arrow beside each train shows whether it comes from the west or the east.</li>'+
    '<li><b>Signal in.</b> Tap the west or east signal when the platform is free.</li>'+
    '<li><b>Send off.</b> When everyone is aboard and it is time to leave, tap Send.</li></ol>'+
    '<p>Platform 1 is beside the building. Platforms 2, 3 and 4 are over the footbridge, so boarding there takes longer. Two trains can use the points together when their paths do not cross.</p>'+
    '<p>Expect surprises. An <b>express</b> does not stop, so it needs a free platform and clear points at both ends. Ducks or repairs can <b>close a platform</b>, and trains due there need a new one. Some trains <b>run late</b>, so watch the timetable.</p>'+
    '<p>A train that leaves more than '+Math.round(game.grace/2)+' minutes late costs a heart. The clock starts with your first announcement.</p>'+
    '<p>Keys: 1 to 4 pick a platform for the next train. A and D are the signals. Z, X, C and V send trains. L changes the view. Space pauses.</p>',[['Got it']])
}
function showInstall(){
  $('install').hidden=!way()
  // The title panel has changed height, and on phones the station sits above it.
  world.resize()
}
function install(){
  if(way()==='prompt')return ask()
  modal('Install Station Master','<p>Your browser adds games from its own menu.</p><ol>'+(way()==='apple'?
    '<li>Tap <b>Share</b>. If you cannot see it, look in the <b>•••</b> menu.</li><li>Choose <b>Add to Home Screen</b>. You may need to scroll down.</li><li>Tap <b>Add</b>.</li>':
    '<li>Open the browser menu.</li><li>Choose <b>Install</b> or <b>Add to Home screen</b>.</li>')+
    '</ol>'+(way()==='apple'?'<p>The installed game keeps its own progress, so it starts from day 1.</p>':''),[['Got it']])
}
function timetable(){
  const state=t=>t.phase==='scheduled'?'Due '+clock(t.due):t.phase==='approach'?'Approaching':t.phase==='entering'?'Arriving':t.phase==='platform'?'At platform '+(t.route+1):t.late?'Left late':'Left on time'
  modal('Timetable',game.trains.map(t=>'<div class="row d'+t.to+'">'+symbol(t.to)+from(t)+'<span>'+clock(t.leaves)+'  '+name(t)+(t.express?' express':'')+'</span><small>'+state(t)+'</small></div>').join(''),[['Back to the station']])
}
// Shown when the game has changed to lighter graphics by itself.
const graphics=()=>world.quality.level?'<p>Light graphics are on, for a smoother ride on this device.</p>':''
function menu(){
  modal('Game menu','<p>Day '+game.day+' • '+game.departed+' of '+game.goal+' trains sent</p>'+graphics(),[
    ['Back to the station'],['How to play',help,true],['Title screen',showHome,true],['Light and weather: '+skies[sky].toLowerCase(),chooseSky,true],['Restart day',()=>modal('Restart day?','<p>Your departures for this day will reset.</p>',[['Restart',()=>start(game.day)],['Cancel',null,true]]),true],
    ...(game.day>1?[['Start again from day 1',()=>modal('Start again from day 1?','<p>You are on day '+game.day+'. This replaces your saved day.</p>',[['Start again',()=>{saveDay(1);start(1)}],['Cancel',null,true]]),true]]:[])
  ])
}
function chooseSky(){
  modal('Light and weather','<p>This changes only how the station looks and sounds.</p>',Object.entries(skies).map(([id,label])=>[label,()=>{
    sky=id
    saveSky(id)
    dialog.close()
    dirty=true
  },id!==sky]))
}
function finish(){
  const win=game.end==='won'
  // Saved as soon as the day is won, before the next one is opened.
  const saved=win&&saveDay(game.day+1)
  modal(win?'Day complete!':'Station closed early','<p>'+(win?'All '+game.goal+' trains are away. '+game.punctual+' left on time.':'You sent '+game.departed+' of '+game.goal+' trains before three ran late.')+'</p><p>'+(win?'Tomorrow is busier, with less time between trains.'+(saved?' Your progress is saved.':''):'Announce platforms early, and keep one free for the next arrival.')+'</p>',[[win?'Start day '+(game.day+1):'Try again',()=>start(game.day+(win?1:0))]],true)
}
function controls(){
  for(const id of ['settings','plus','minus','center','flag'])$(id).innerHTML=icon(id)
  for(const id of ['schedule','free'])$(id).insertAdjacentHTML('afterbegin',icon(id))
  $('logo').innerHTML=$('emblem').innerHTML=icon('loco')
  $('build').innerHTML=icon('free')+'Free build'
  $('learn').innerHTML=icon('schedule')+'How to play'
  $('play').onclick=play
  $('build').onclick=()=>{$('free').click();suggestTurn()}
  $('learn').onclick=help
  $('install').innerHTML=icon('install')+'Install'
  $('install').onclick=install
  watch(done=>{
    if(done)notice('Station Master is installed')
    showInstall()
  })
  showInstall()
  const setSpeed=n=>{speed=n;$('speed').textContent=speed+'×'}
  const close=()=>{dialog.close();$('notice').textContent=''}
  let lastSpeed
  editor=new Editor(world,{close,tone,audio,notice,modal,graphics,speed:setSpeed,back(){
    setSpeed(lastSpeed)
    canvas.style.cursor=''
    $('tip').shown=null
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
  canvas.onwheel=e=>{e.preventDefault();if(!titled||world.free)world.magnify(Math.exp(-e.deltaY*.0012),e.clientX,e.clientY)}
  canvas.oncontextmenu=e=>{if(world.free)e.preventDefault()}
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId)
    if(world.free)editor.down(e)
  }
  canvas.onpointermove=e=>{
    if(!e.isPrimary)return
    if(world.free)editor.move(e)
    else if(!titled&&canvas.hasPointerCapture(e.pointerId))world.pan(e.movementX,e.movementY)
  }
  canvas.onpointerup=e=>{if(world.free&&e.isPrimary)editor.up(e)}
  canvas.onpointercancel=()=>{if(world.free)editor.cancel()}
  canvas.onpointerleave=()=>{if(world.free){editor.hover=null;editor.guide()}}
  window.onresize=()=>world.resize()
  window.onkeydown=e=>{
    if(dialog.open || e.altKey || e.repeat)return
    if(e.key.toLowerCase()==='m'&&!e.ctrlKey&&!e.metaKey)return $('music').click()
    if(world.free)return editor.key(e)
    if(titled){
      if(e.key==='Enter'&&document.activeElement===document.body){e.preventDefault();play()}
      return
    }
    if(e.ctrlKey || e.metaKey)return
    const k=e.key.toLowerCase()
    if(k===' '){e.preventDefault();$('pause').click()}
    if(k==='escape')world.stand?look(null):menu()
    if(k==='l')look(world.stand?[...platformZ.keys(),null][world.stand.platform+1]:0)
    if(k>='1'&&k<=String(platformZ.length)&&k.length===1)announce(game.waiting.find(t=>t.platform===undefined),Number(k)-1)
    const side=sides.findIndex(s=>s.key.toLowerCase()===k),bay=sendKeys.indexOf(k.toUpperCase())
    if(side>=0)admit(sides[side].dir)
    if(bay>=0)send(bay)
  }
}
// A newer version is shown from the title screen only, and never while a shift
// waits behind it, because opening the page again would start that day over.
const canRefresh=()=>updated&&titled&&!world.free&&!dialog.open&&!held?.game.started
async function init(){
  world=new World(canvas)
  await world.load()
  controls()
  showHome()
  let before=performance.now(),lastDraw=0
  function frame(now){
    if(canRefresh())return location.reload()
    const gap=now-before,{quality}=world
    if(!quality.due(gap)){
      requestAnimationFrame(frame)
      return
    }
    const busy=!document.hidden&&!dialog.open&&(world.free?editor.running:!paused&&game.started)
    if(quality.watch(gap,busy))world.simplify()
    const dt=Math.min((now-before)/1000,.2)
    before=now
    if(world.free){
      audio.rain=0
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
        step(Math.min(1/60,left))
        left-=1/60
      }
      if(game.end)titled?demo():finish()
    }
    audio.rain=paused?0:world.air.rain
    audio.update(dt,running&&!titled?nearestTrain():null)
    if(running || dirty || world.dirty || (animate && now-lastDraw>=65)){
      update()
      lastDraw=now
    }
    requestAnimationFrame(frame)
  }
  update()
  $('loading').remove()
  keepOffline()
  requestAnimationFrame(frame)
}
init().catch(e=>{console.error(e);$('loading').textContent='Could not load the railway. Enable WebGL and reload.'})
