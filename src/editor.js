import {Network,Traffic,coords,fit,vehicles,roadside,location,level,floor,top,roster,carriages,longest,muster,rearEngine,innerEngine} from './network.js'
import {Yard,portraits,toWorld} from './yard.js'
import {blank,example,mountain,junction,pass} from './layouts.js'
import {Signalbox,title} from './signalbox.js'
import {Desk,hint,sendKeys} from './desk.js'
import {Stand} from './stand.js'
import {voice} from './sound.js'
import {Ride} from './ride.js'
import {icon} from './icons.js'

const $=id=>document.getElementById(id)
const crashKey='pine-valley-crashes'
const family=name=>name.replace(/-[abc]$/,'')
const storageKey='pine-valley-layout-v1'
const hints={
  track:'Drag between dots or tap two points to lay track',
  signal:'Tap a track to add a light. Tap the light to change it.',
  bridge:'',
  switch:'Start on a track and draw a branch. Tap its arrow to switch.',
  train:'Pick an engine and tap a rail',
  station:'Choose 1 to 4 platforms. Tap the map to move the station',
  erase:'Tap to remove a train, light, station or section of track',
  pan:'Drag to move the map. Scroll or use + to zoom.'
}
const structures={
  overpass:['overpass','Overpass','Drag across a line to pass over it. Ramps are added at both ends.'],
  raised:['raised','Raised track','Draw track up high. Join it to the ground with an overpass.'],
  tunnel:['tunnel','Tunnel','Drag between dots to lay track through a hill']
}
const tools=[
  ['track','build','Track'],['signal','dispatch','Signal'],['switch','branch','Switch'],['bridge','overpass','Bridge'],
  ['station','station','Station'],['train','loco','Train'],['erase','erase','Erase'],
  ['pan','pan','Pan'],['run','play','Run']
]

export class Editor {
  constructor(world,ui){
    this.world=world
    this.ui=ui
    this.net=blank()
    this.undo=[]
    this.redo=[]
    this.mode='track'
    this.kind=0
    this.picked=false
    this.chosen=null
    this.shelf='engines'
    this.structure='overpass'
    this.anchor=this.hover=this.press=null
    this.sim=null
    this.paused=false
    this.saved=true
    try{
      const json=localStorage.getItem(storageKey)
      const saved=json&&Network.read(json)
      if(saved&&(saved.links.size||saved.station))this.net=saved
    }catch{this.saved=false}
    this.safe=true
    try{this.safe=localStorage.getItem(crashKey)!=='on'}catch{}
    for(const [id,glyph,name] of tools){
      const btn=document.createElement('button')
      btn.id='tool-'+id
      btn.innerHTML=icon(glyph)+name
      btn.onclick=()=>id==='run'?this.toggleRun():this.select(id)
      $('toolbox').append(btn)
    }
    for(const name of ['undo','redo']){
      $(name).innerHTML=icon(name)
      $(name).onclick=()=>this.history(name)
    }
    for(const [id,glyph,name] of [['view-map','flag','Map'],['view-follow','loco','Follow'],['view-cab','cab','Cab'],['view-stand','station','Platform'],['next-train','arrow','Next train']]){
      $(id).innerHTML=icon(glyph)+name
      $(id).onclick=()=>id==='next-train'?this.view(this.world.ride.view,(this.world.ride.train+1)%this.sim.trains.length):this.view(id.slice(5))
    }
    this.count=this.net.station?.count??4
    $('platforms').innerHTML='<span>Platforms</span>'
    for(let n=1;n<5;n++){
      const btn=document.createElement('button')
      btn.id='platforms-'+n
      btn.textContent=n
      btn.title=n+(n>1?' platforms':' platform')
      btn.setAttribute('aria-label',btn.title)
      btn.onclick=()=>this.resize(n)
      $('platforms').append(btn)
    }
    this.assisted=false
    this.desk=new Desk($('yard-desk'),$('devices'),{
      announce:(t,p)=>this.order(box=>{const problem=box.announce(t,p);if(!problem)this.say(t);return problem}),
      admit:side=>this.order(box=>box.admit(side)),
      send:p=>this.order(box=>box.send(p)),
      auto:()=>this.order(box=>{
        box.auto=this.assisted=!this.assisted
        this.ui.notice(box.auto?'The assistant is working the desk':'The desk is yours')
      })
    })
    for(const [id,[glyph,name]] of Object.entries(structures)){
      const btn=document.createElement('button')
      btn.id='build-'+id
      btn.innerHTML=icon(glyph)+name
      btn.onclick=()=>{this.structure=id;this.cancel()}
      $('structures').append(btn)
    }
    $('horn').innerHTML=icon('horn')+'<span>Horn</span>'
    $('horn').onclick=()=>this.honk()
    $('back').innerHTML=icon('arrow')
    $('back').onclick=()=>this.leave()
    $('layouts').onclick=()=>this.layouts()
    $('open-layout').onchange=async e=>{
      const file=e.target.files[0]
      if(!file)return
      e.target.value=''
      try{
        if(file.size>150000)throw Error('Layout too large')
        this.replace(Network.read(await file.text()))
      }catch{this.ui.modal('Cannot open layout','<p>Choose a JSON layout exported from Free build.</p>',[['OK']])}
    }
  }
  get box(){return this.sim?.box??null}
  // Carry out an instruction from the desk, and say why when it is not possible.
  order(fn){
    if(!this.box)return
    this.paused=false
    const problem=fn(this.box)
    if(problem){this.ui.tone(190,.16,150);this.ui.notice(problem)}
    this.world.dirty=true
    this.status()
  }
  say(t){
    this.ui.audio.chime()
    this.ui.audio.say('The '+title(t)+' will arrive at platform '+['one','two','three','four'][t.platform]+'.')
  }
  station(type,t){
    const {audio,tone}=this.ui
    if(type==='bell')audio.bell(t.side?1.26:1)
    else if(type==='signal')tone(480,.13,740)
    else if(type==='arrive')tone(300,.25,210)
    else if(type==='ready')tone(780,.16,1040)
    else if(type==='depart'){
      audio.whistle()
      setTimeout(()=>{if(this.sim?.trains.includes(t))audio.horn(voice(roster[t.kind][0]),.5)},650)
    }
    this.status()
  }
  // Views: map, follow, cab and platform. The others put the camera at track level.
  view(name,train=this.world.ride?.train??0){
    const w=this.world
    if(name==='map')w.ride=null
    else if(name==='stand'){
      // Choosing it again walks on to the next platform.
      const p=w.ride?.view==='stand'?(w.ride.platform+1)%this.net.station.count:0
      if(!w.ride)this.ui.notice('Drag to look around • Scroll to look closer')
      w.ride=new Stand(p,toWorld(this.net.station))
    }
    else{
      if(!w.ride||w.ride.view==='stand'){
        w.ride=new Ride()
        this.ui.notice('Drag to look around • Scroll to move closer')
      }
      if(w.ride.view!==name)w.ride.look(name)
      if(w.ride.train!==train)w.ride.board(train)
    }
    document.body.classList.toggle('riding',!!w.ride)
    w.dirty=true
    this.status()
  }
  enter(){
    this.world.free=true
    document.body.classList.add('free')
    this.world.reset()
    if(!this.yard){
      this.yard=new Yard(this.world,$('guides'))
      this.stable()
    }
    this.ui.close()
    this.ui.speed(1)
    this.refresh()
    if(!this.net.station)this.ui.notice('Choose Station to add Pine Valley to this railway')
  }
  stable(){
    const stock=[...roster,...carriages.slice(0,innerEngine)]
    this.faces=portraits(stock)
    this.faces.forEach((src,i)=>{
      const btn=document.createElement('button'),img=new Image()
      const car=i-roster.length
      img.src=src
      img.alt=''
      btn.title=stock[i][1]
      btn.setAttribute('aria-label',btn.title)
      btn.append(img)
      btn.onclick=car<0?()=>{this.kind=i;this.picked=true;this.status()}:()=>this.couple(car)
      $(car<0?'engines':'carriages').append(btn)
    })
    $('uncouple').innerHTML=icon('minus')
    $('uncouple').onclick=()=>this.uncouple()
    $('join').innerHTML=icon('link')+'Join'
    $('join').onclick=()=>this.join()
    for(const shelf of ['engines','carriages']){
      $('show-'+shelf).onclick=()=>{this.shelf=shelf;this.picked=false;this.status()}
      $(shelf).onwheel=e=>{
        if(e.deltaX||e.ctrlKey)return
        e.preventDefault()
        $(shelf).scrollLeft+=e.deltaY
      }
    }
  }
  // Try a change to the trains on a copy, and keep it only if they still fit.
  arrange(id,change){
    const trial=Network.read(this.net.serialize())
    change(trial)
    const engine=trial.engines.get(id),wanted=engine.cars.length
    if(wanted>(this.net.engines.get(id)?.cars.length??0)&&muster(trial,id,engine).cars.length<wanted){
      this.ui.notice('Lay more track to fit another carriage')
      return false
    }
    if(trial.shared()&&!this.net.shared()){
      this.ui.notice('Each platform has room for one train')
      return false
    }
    if(new Traffic(trial).crowded()&&!new Traffic(this.net).crowded()){
      this.ui.notice('Not enough room here for this train')
      return false
    }
    this.edit(()=>{this.net=trial})
    return true
  }
  couple(car){
    const id=this.chosen
    if(id===null){this.ui.notice('Tap a train on the map first');return}
    if(this.net.engines.get(id).cars.length>=longest){this.ui.notice('A train can pull up to '+longest+' carriages');return}
    this.arrange(id,net=>{
      const {cars}=net.engines.get(id)
      // Coaches go in front of an engine that is already at the rear.
      const rear=!carriages[car][2]&&carriages[cars.at(-1)]?.[2]
      cars.splice(cars.length-(rear?1:0),0,car)
    })
  }
  join(){
    const id=this.chosen,trial=Network.read(this.net.serialize())
    const front=id===null?null:trial.join(id)
    if(front===null)return
    const {cars}=trial.engines.get(front)
    if(cars.length>longest){this.ui.notice('A train can pull up to '+longest+' carriages');return}
    if(!this.arrange(front,net=>net.join(id)))return
    this.chosen=front
    this.ui.notice('Trains joined')
    this.status()
    this.guide()
  }
  uncouple(){
    const id=this.chosen
    if(id!==null)this.edit(()=>{
      const engine=this.net.engines.get(id)
      this.net.engines.set(id,{...engine,cars:engine.cars.slice(0,-1)})
    })
  }
  leave(){
    this.ui.close()
    this.view('map')
    this.sim=null
    this.anchor=this.hover=this.press=null
    this.outlook=null
    this.world.free=false
    document.body.classList.remove('free','manned')
    this.world.reset()
    this.ui.back()
  }
  save(){
    try{
      localStorage.setItem(storageKey,this.net.serialize())
      this.saved=true
    }catch{this.saved=false}
  }
  edit(change,rebuild=true){
    const before=this.net.serialize()
    change()
    if(this.net.serialize()===before)return
    this.undo.push(before)
    if(this.undo.length>100)this.undo.shift()
    this.redo=[]
    this.save()
    this.ui.tone(400,.08,190)
    this.refresh(rebuild)
  }
  history(which){
    if(this.sim||!this[which].length)return
    this[which==='undo'?'redo':'undo'].push(this.net.serialize())
    this.net=Network.read(this[which].pop())
    this.anchor=null
    this.save()
    this.refresh()
  }
  replace(layout){
    this.ui.close()
    this.select('track')
    this.edit(()=>{this.net=layout})
  }
  layouts(){
    this.ui.modal('Railway layouts','<p>Changing layouts replaces the current map. Undo restores it. Export a copy to keep more than one network.</p>',[
      ['Export layout',()=>{
        const link=document.createElement('a')
        link.href=URL.createObjectURL(new Blob([this.net.serialize()],{type:'application/json'}))
        link.download='Station Master Railway.json'
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),1000)
        this.ui.close()
      }],
      ['Import layout',()=>$('open-layout').click(),true],
      ['Try an example',()=>this.replace(example()),true],
      ['Try bridges and tunnels',()=>this.replace(mountain()),true],
      ['Grand junction (6 trains)',()=>this.replace(junction()),true],
      ['Mountain pass (6 trains)',()=>this.replace(pass()),true],
      ['New blank map',()=>this.replace(blank()),true]
    ])
  }
  help(){
    this.ui.modal('Free build',
      '<p>Draw tracks between dots. Tap the last dot again or press Esc to finish. Drag with the right mouse button to pan.</p>'+
      '<p>Draw a branch from a rail to make a switch. Tap its arrow to choose between the two exits. Trains joining from a branch always carry on forwards. Two lines that cross straight over each other need no switch. Diagonals crossing between dots stay separate.</p>'+
      '<p>Bridge has three pieces. Overpass climbs over other track and comes back down, and needs at least seven dots. Raised track stays up high. Tunnel runs through a hill.</p>'+
      '<p>There is one station. Station moves it and sets how many platforms it has, from one to four. The points and signals lay themselves out to match. Join your track to its west and east ends. Lights go anywhere else on the rails, and red stops trains in either direction.</p>'+
      '<p>Choose Run to open the station. Every train that reaches it waits for you: pick a platform, tap the west or east signal, and tap Send when it is ready. Auto lets an assistant do it while you ride along. Keys are the platform numbers, A and D, and Z, X, C and V.'+
      '<p>Trains wait for each other at junctions. If two meet head-on, one backs away. You can allow crashes in the game menu.</p>'+
      '<p>Choose Train, pick an engine and tap a rail. Then pick carriages to couple behind it, or an engine for the rear. An engine placed right beside a train couples to it. Join connects the chosen train to the one next to it. Tap the train again to turn it. Tap another train to select it, or pick a different engine and tap a train to swap its engine. Then choose Run. Trains back out of dead ends. Tap a moving train, or press L, to ride along. Follow trails the train, Cab shows the view from the front and Platform lets you stand at the station. Press H for the horn. Space pauses. Stop returns them to their starting positions.</p>'+
      '<p>Erase removes items and tunnels before rails. Undo and redo work in build mode. Layouts lets you try an example or keep copies of your network.</p>',
      [['Got it']])
  }
  menu(){
    this.ui.modal('Free build','<p>'+this.net.links.size+' track points · '+this.net.engines.size+' trains · '+this.net.signals.size+' lights · '+this.net.points.size+' switches</p>'+this.ui.graphics(),[
      ['Back to map'],[this.safe?'Allow crashes':'Prevent crashes',()=>{
        this.safe=!this.safe
        if(this.sim)this.sim.safe=this.safe
        try{localStorage.setItem(crashKey,this.safe?'off':'on')}catch{}
        this.ui.close()
        this.ui.notice(this.safe?'Trains now wait for each other':'Trains can now crash')
      },true],['Railway layouts',()=>this.layouts(),true],['How to play',()=>this.help(),true],['Return to the station',()=>this.leave(),true]
    ])
  }
  select(tool){
    this.mode=tool
    this.chosen=null
    this.picked=false
    this.shelf='engines'
    this.sim=null
    this.paused=false
    this.anchor=this.hover=this.press=null
    this.view('map')
    this.man()
    this.refresh(false)
  }
  // The desk takes the lower part of the screen while the station is open.
  man(){
    const w=this.world
    if(document.body.classList.toggle('manned',!!this.box)===!!this.outlook)return
    if(this.box){
      this.outlook={cx:w.cx,cz:w.cz,zoom:w.zoom}
      w.reset()
    }else{
      Object.assign(w,this.outlook)
      this.outlook=null
      w.resize()
    }
  }
  toggleRun(){
    if(this.sim){this.select(this.mode);return}
    if(!this.net.engines.size){
      if(this.net.links.size)this.select('train')
      this.ui.notice(this.net.links.size?'Place a train on the rails first':'Draw some track and place a train first')
      return
    }
    this.anchor=this.hover=this.press=null
    this.sim=new Traffic(this.net,this.safe)
    if(this.net.station){
      new Signalbox(this.sim,(type,t)=>this.station(type,t)).auto=this.assisted
      this.man()
    }
    this.heard=0
    this.fresh=true
    this.paused=false
    this.yard.join()
    this.refresh(false)
  }
  pause(){
    if(!this.sim)return this.toggleRun()
    this.paused=!this.paused
    this.refresh(false)
  }
  activate(id,type){
    this.edit(()=>{
      if(type==='signal')this.net.signals.set(id,!this.net.signals.get(id))
      else this.net.turn(id)
    },false)
  }
  pick(e){
    const ground=this.mode==='track'||this.mode==='bridge'&&this.structure==='tunnel'
    return this.yard.pick(e.clientX,e.clientY,ground?null:this.net)
  }
  // Lay track on a copy first, so a blocked route changes nothing.
  construct(kind,a,b){
    const trial=Network.read(this.net.serialize())
    try{trial.lay(a,b,kind)}
    catch(e){this.ui.notice(e.message);return}
    this.edit(()=>{this.net=trial})
  }
  place(id){
    const n=this.net,tool=this.mode
    if(tool==='track'||tool==='switch'||tool==='bridge'){
      if(this.anchor===id)this.anchor=null
      else if(this.anchor!==null){
        const start=this.anchor
        const kind=tool==='bridge'?this.structure:'track'
        this.anchor=tool==='switch'||kind==='overpass'?null:kind==='raised'?id%floor+top*floor:id
        this.construct(kind,start,id)
      }else if(tool==='switch'&&!n.links.has(id))this.ui.notice('Start the branch on existing track')
      else if(tool==='switch'&&level(id)%top)this.ui.notice('Start the branch on level track, not on a ramp')
      else this.anchor=id
      this.status()
      this.guide()
      return
    }
    if(tool==='station'){this.found(id);return}
    if(tool==='erase'&&n.owner(id)===null&&(n.covers(id)||n.swept(id)||n.station?.nodes.has(id))){
      this.edit(()=>n.demolish())
      this.ui.notice('Station removed. Undo brings it back')
      return
    }
    if(!n.links.has(id)){this.ui.notice('Select a point on the rails');return}
    if(tool==='train'){this.shunt(id);return}
    if(tool==='signal'&&n.station?.nodes.has(id)){this.ui.notice('The station has its own signals');return}
    this.edit(()=>{
      if(tool==='signal')n.signals.set(id,n.signals.has(id)?!n.signals.get(id):false)
      if(tool==='erase'){
        const train=n.owner(id)
        train===null?n.erase(id):n.engines.delete(train)
      }
    })
  }
  // The points, signals and desk follow from the number of platforms.
  resize(count){
    this.count=count
    if(this.net.station&&this.net.station.count!==count){
      const trial=Network.read(this.net.serialize())
      try{trial.platforms(count)}
      catch(e){this.count=this.net.station.count;this.ui.notice(e.message);return}
      if(new Traffic(trial).crowded()&&!new Traffic(this.net).crowded()){this.count=this.net.station.count;this.ui.notice('A train is in the way here');return}
      this.edit(()=>{this.net=trial})
    }
    this.status()
  }
  // There is one station, so placing it again moves it.
  found(id){
    const trial=Network.read(this.net.serialize()),moved=!!trial.station
    try{const count=trial.station?.count??this.count
      trial.settleStation(...fit(...coords(id),count),count)}
    catch(e){this.ui.notice(e.message);return}
    if(new Traffic(trial).crowded()&&!new Traffic(this.net).crowded()){this.ui.notice('A train is in the way here');return}
    if(trial.serialize()===this.net.serialize())return
    this.edit(()=>{this.net=trial})
    this.ui.notice(moved?'Station moved':'Join your track to the west and east ends')
  }
  // Place a train, swap its engine for a newly picked one, select it, or turn it.
  shunt(point){
    const owner=this.net.owner(point)
    if(owner===null){
      if(this.net.station?.nodes.has(point)&&!this.net.station.lines.some(line=>line.includes(point))){
        this.ui.notice('Place trains at a platform or out on the line')
        return
      }
      // An engine placed right beside a train couples to it.
      const train=this.net.nearby([point],1)
      if(train!==null&&this.net.engines.get(train).cars.length<longest){
        const before=this.net
        this.chosen=train
        this.couple(rearEngine+this.kind)
        if(this.net!==before)this.ui.notice('Coupled. Leave two dots free for a separate train')
        this.picked=false
        this.shelf='carriages'
        this.status()
        this.guide()
        return
      }
    }
    const id=owner??point
    const engine=this.net.engines.get(id)
    const swap=engine&&this.picked&&engine.kind!==this.kind
    let done=true
    if(swap)done=this.arrange(id,net=>{net.engines.get(id).kind=this.kind})
    else if(!engine||this.chosen===id)done=this.arrange(id,net=>net.train(id,engine?.kind??this.kind))
    if(!done)return
    this.chosen=id
    this.picked=false
    this.shelf='carriages'
    this.status()
    $('carriages').scrollLeft=0
    this.guide()
  }
  down(e){
    const id=this.pick(e)
    this.press={sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,id,pan:!!this.sim||this.mode==='pan'||e.button!==0||e.shiftKey}
  }
  move(e){
    const p=this.press
    if(p?.pan){
      if(!p.moved&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<6)return
      p.moved=true
      this.world.pan(e.clientX-p.x,e.clientY-p.y)
      p.x=e.clientX;p.y=e.clientY
      return
    }
    if(this.sim)return
    const id=this.pick(e)
    if(p && p.id!==null && id!==p.id && id!==null && !p.drag &&
      (this.mode==='track'||this.mode==='bridge'||this.mode==='switch'&&this.net.links.has(p.id))){
      p.drag=true
      this.anchor=p.id
      this.status()
    }
    if(id!==this.hover){this.hover=id;this.guide()}
  }
  up(e){
    const p=this.press
    this.press=null
    if(!p)return
    if(p.pan){
      if(e.button===2)this.cancel()
      else if(this.sim&&!p.moved&&e.button===0){
        const train=this.yard.hit(this.net,this.sim,e.clientX,e.clientY)
        if(train!==null)this.view(this.world.ride?.view==='cab'?'cab':'follow',train)
      }
      return
    }
    const id=this.pick(e)
    if(id!==null && p.id!==null)this.place(id)
    if(p.drag)this.cancel()
    if(e.pointerType==='touch'){this.hover=null;this.guide()}
  }
  cancel(){
    this.anchor=this.hover=this.press=null
    this.status()
    this.guide()
  }
  key(e){
    const k=e.key.toLowerCase()
    if((e.ctrlKey||e.metaKey)&&['z','y'].includes(k)){
      e.preventDefault()
      this.history(k==='y'||e.shiftKey?'redo':'undo')
    }else if(k==='escape'){
      if(this.anchor!==null)this.cancel()
      else if(this.world.ride)this.view('map')
      else if(this.sim)this.toggleRun()
      else this.menu()
    }else if(k===' '){e.preventDefault();this.pause()}
    else if(k==='h')this.honk()
    else if(this.sim&&(k==='l'||k==='c'&&!this.box)){
      const views=['map','follow','cab',...this.box?['stand']:[]]
      this.view(views[(views.indexOf(this.world.ride?.view??'map')+1)%views.length])
    }else if(this.box&&!e.ctrlKey&&!e.metaKey){
      const bay=sendKeys.indexOf(k.toUpperCase()),t=this.box.waiting.find(t=>t.platform===undefined)
      if(k>='1'&&k<=String(this.net.station.count)&&k.length===1&&t)this.desk.act.announce(t,Number(k)-1)
      else if(k==='a'||k==='d')this.desk.act.admit(k==='d'?1:0)
      else if(bay>=0)this.desk.act.send(bay)
    }
  }
  status(){
    const running=!!this.sim
    $('saved').textContent=running?(this.paused?'Paused':'Running')+' • '+(this.box?this.box.departed+' sent':this.sim.visits+(this.sim.visits===1?' stop':' stops')):
      this.saved?'Saved locally':'Export to save'
    $('undo').disabled=running||!this.undo.length
    $('redo').disabled=running||!this.redo.length
    $('pause').innerHTML=icon(!running||this.paused?'play':'pause')
    $('pause').title=!running?'Run trains':this.paused?'Resume':'Pause'
    $('pause').setAttribute('aria-label',$('pause').title)
    $('tool-run').innerHTML=running?icon('stop')+'Stop':icon('play')+'Run'
    for(const [id] of tools){
      const selected=running?id==='run':this.mode===id
      $('tool-'+id).classList.toggle('selected',selected)
      $('tool-'+id).setAttribute('aria-pressed',selected)
    }
    if(!this.net.engines.has(this.chosen))this.chosen=null
    const cars=this.net.engines.get(this.chosen)?.cars.length
    $('stock').hidden=running||this.mode!=='train'
    for(const shelf of ['engines','carriages']){
      $(shelf).hidden=this.shelf!==shelf
      $('show-'+shelf).classList.toggle('selected',this.shelf===shelf)
      $('show-'+shelf).setAttribute('aria-pressed',this.shelf===shelf)
    }
    $('uncouple').disabled=!cars
    $('join').disabled=this.chosen===null||this.net.neighbor(this.chosen)===null
    // Show the stock that matches the chosen engine first.
    const chosen=this.net.engines.get(this.chosen)
    ;[...$('carriages').children].forEach((btn,i)=>{
      const [name,,rear]=carriages[i]
      const match=chosen&&family(name)===family(roster[chosen.kind][0])
      btn.style.order=!match?0:rear?name===roster[chosen.kind][0]?-3:-1:-2
    })
    $('structures').hidden=running||this.mode!=='bridge'
    for(const id of Object.keys(structures)){
      $('build-'+id).classList.toggle('selected',this.structure===id)
      $('build-'+id).setAttribute('aria-pressed',this.structure===id)
    }
    $('platforms').hidden=running||this.mode!=='station'
    const count=this.net.station?.count??this.count
    if(this.yard)this.yard.count=count
    for(let n=1;n<5;n++){
      $('platforms-'+n).classList.toggle('selected',n===count)
      $('platforms-'+n).setAttribute('aria-pressed',n===count)
    }
    const view=this.world.ride?.view??'map'
    $('views').hidden=!running
    $('view-stand').hidden=!this.box
    $('view-stand').innerHTML=icon('station')+'Platform'+(view==='stand'?' '+(this.world.ride.platform+1):'')
    for(const name of ['map','follow','cab','stand']){
      $('view-'+name).classList.toggle('selected',view===name)
      $('view-'+name).setAttribute('aria-pressed',view===name)
    }
    $('next-train').hidden=!running||['map','stand'].includes(view)||this.sim.trains.length<2
    ;[...$('engines').children].forEach((btn,kind)=>{
      btn.classList.toggle('selected',kind===this.kind)
      btn.setAttribute('aria-pressed',kind===this.kind)
    })
    $('tip').textContent=running?(this.paused?'Paused • Space to resume':this.box?hint(this.box):view==='map'?'Tap a train to ride along':''):
      this.anchor!==null?'Tap the next dot • Tap the same dot to finish':
      this.mode==='bridge'?structures[this.structure][2]:
      this.mode!=='train'||this.shelf==='engines'?hints[this.mode]:
      this.chosen===null?'Tap a train to add carriages':'Pick carriages to couple • Tap the train to turn it'
    $('valley').style.cursor=running||this.mode==='pan'?'grab':'crosshair'
  }
  refresh(rebuild=true){
    if(rebuild)this.yard.rebuild(this.net)
    this.yard.signs(this.net,this.box)
    this.status()
    // Keep the buttons that are already there, so only the changed one moves.
    const old=new Map((this.devices??[]).map(d=>[d.kind+d.id,d]))
    this.devices=[]
    for(const [kind,items] of [['home',this.net.station?.gates.map((id,side)=>[id,!!this.box?.green(side)])??[]],['signal',this.net.signals],['switch',this.net.points]]){
      for(const [id,value] of items){
        let device=old.get(kind+id)
        if(device)old.delete(kind+id)
        else{
          const el=document.createElement('button')
          el.className='marker '+(kind==='home'?'signal home':kind)
          el.innerHTML=kind!=='switch'?'<i></i><i></i>':icon('arrow')
          el.onclick=()=>kind==='home'?this.desk.act.admit(this.net.station.gates.indexOf(id)):this.activate(id,kind)
          $('devices').append(el)
          device={el,id,kind}
        }
        const {el}=device
        device.value=value
        if(kind!=='switch')el.classList.toggle('go',value)
        el.title=kind==='home'?(id===this.net.station.gates[0]?'West':'East')+' station signal':kind==='signal'?(value?'Green signal':'Red signal'):'Change switch'
        el.setAttribute('aria-label',el.title)
        this.devices.push(device)
      }
    }
    for(const {el} of old.values())el.remove()
    this.world.dirty=true
  }
  guide(){
    this.yard.guide(this.net,this.sim?null:this.mode,this.anchor,this.hover,this.mode==='train'?this.chosen:null,this.mode==='bridge'?this.structure:'track')
    for(const {el,kind} of this.devices){
      const interactive=this.sim||this.mode===kind&&this.anchor===null
      el.style.pointerEvents=interactive?'auto':'none'
    }
  }
  get running(){return !!this.sim&&!this.paused}
  draw(dt){
    const w=this.world
    const moving=this.sim&&!this.paused&&dt>0
    if(moving){
      const old=this.sim.visits
      for(let left=dt;left>0;left-=1/60)this.sim.tick(Math.min(1/60,left))
      if(old!==this.sim.visits){this.status();this.ui.tone(720,.26,930)}
      if(this.sim.crash){
        this.paused=true
        this.ui.tone(180,.5,50)
        this.ui.modal('Collision!','<p>Your layout is safe. Change a signal or switch before your next run.</p>',[
          ['Back to build',()=>{this.ui.close();this.select('signal')}]
        ],true)
      }
    }
    // The hint line and the station signals follow the trains.
    const box=this.box,news=box?[hint(box),box.green(0),box.green(1)].join():''
    if(news!==this.news){
      this.news=news
      if(this.sim)this.refresh(false)
    }
    if(!moving&&!w.dirty)return
    if(w.dirty&&!w.ride){
      this.guide()
      for(const device of this.devices){
        const {el,id,kind,value}=device
        const [x,z,y]=location(id)
        const hasVertical=this.net.neighbors(id).some(n=>location(n)[w.portrait?1:0]===(w.portrait?z:x))
        const beside=kind!=='switch'&&(hasVertical||this.net.points.has(id))
        const offset=beside?Math.min(.85,26/w.scale):0
        el.style.display=''
        w.place(el,x+(w.portrait?0:offset),z+(w.portrait?offset:0),y,kind==='switch'?0:-26)
        if(kind==='switch'){
          const [a,b]=location(value)
          const angle=w.portrait?Math.atan2((x-a)*w.pitch,b-z):Math.atan2((b-z)*w.pitch,a-x)
          // Turn the short way round. A new arrow appears already pointing the right way.
          const fresh=device.angle===undefined,turn=fresh?0:angle-device.angle
          const change=Math.atan2(Math.sin(turn),Math.cos(turn))
          if(fresh||Math.abs(change)>.001){
            device.angle=fresh?angle:device.angle+change
            el.firstChild.style.transition=fresh?'none':''
            el.firstChild.style.rotate=device.angle+'rad'
          }
        }
      }
    }
    if(w.dirty&&w.ride)this.guide()
    this.yard.draw(this.net,this.sim,moving?dt:0)
    if(w.ride)this.signposts()
    const site=this.net.station
    // With light graphics the desk follows ten times a second, and at once after a tap.
    const now=performance.now(),follow=w.dirty||!w.quality.level||!(now-this.followed<95)
    if(follow)this.followed=now
    this.desk.draw(follow,box,site,w,this.faces,site&&toWorld(site),t=>vehicles(this.net,t,this.sim.rulers)[t.backward?t.cars.length:0])
    if(box&&follow)for(const {el,id,kind} of this.devices)if(kind==='home')el.classList.toggle('can',!box.refuseEntry(site.gates.indexOf(id)))
    w.dirty=false
  }
  // The ride views have real posts and plates. Invisible buttons on top keep them clickable.
  signposts(){
    const {ride,w,high:h}=this.world
    for(const {el,id,kind} of this.devices){
      const [x,z,y]=location(id),post=kind!=='switch'
      const spot=post?roadside(this.net,id):{x,z}
      const p=ride.project(spot.x,y+(post?1.28+(this.net.tunnels.has(id)?1.3:0):.18),spot.z,w,h)
      const seen=p&&p.x>-40&&p.x<w+40&&p.y>-40&&p.y<h+40
      el.style.display=seen?'':'none'
      if(!seen)continue
      const unit=h/2/Math.tan(ride.camera.fov*Math.PI/360)/p.away
      el.style.left=p.x+'px'
      el.style.top=p.y+'px'
      el.style.transform='translate(-50%,-50%) scale('+Math.max(.8,Math.min(5,unit*(post?.024:.019)))+')'
    }
  }
  // The train whose sound is heard: the one being ridden, or the first moving one.
  listen(speed=1){
    if(!this.sim||this.paused||this.sim.crash)return null
    const ride=this.world.ride?.view==='stand'?null:this.world.ride,{trains}=this.sim
    if(!trains.length)return null
    if(!ride&&!trains[this.heard]?.moving)this.heard=Math.max(0,trains.findIndex(t=>t.moving))
    const index=ride?ride.train:this.heard,train=trains[index]
    const fresh=this.fresh
    if(train.moving)this.fresh=false
    return {kind:voice(roster[train.kind][0]),moving:!!train.moving,level:ride?1:.4,rate:speed,fresh}
  }
  honk(){
    const train=this.sim?.trains[this.world.ride?.train??this.heard??0]
    if(train)this.ui.audio.horn(voice(roster[train.kind][0]),.9)
  }
}
