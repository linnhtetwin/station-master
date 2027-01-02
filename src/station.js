import {evening} from './weather.js'

// One station seen from the stationmaster's office. Everything is measured from
// the middle of the platforms: x runs west to east, z runs away from the building.
export const places=[
  {name:'Maple',sign:'circle',dir:-1},
  {name:'Lakeside',sign:'square',dir:1},
  {name:'Sunhill',sign:'triangle',dir:1},
  {name:'Harbour',sign:'diamond',dir:-1}
]
// Two seconds of play are one minute at the station.
export const timeOfDay=(seconds,opens=480)=>{
  const m=Math.floor(opens+seconds/2)
  return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}
export const platformZ=[-3.4,-1.2,3.2,5.4]
// Platform 1 is beside the building. An island serves 2 and 3, and the far platform serves 4.
export const islands=[1,7.6]
// Eastbound trains (1) use the front main line, westbound trains (-1) the back one.
export const mainZ={1:2.1,[-1]:-.1}
export const platformEnd=6.2
export const throat=[6.5,14]
export const home=-15
export const pitch=1.94
export const length=pitch*4
export const berth=length/2
export const hall=[0,-6.6]
export const floorY=.33
const stairs={x:4.3,foot:6,landings:[-5.5,...islands],y:2.35}
export const footbridge=stairs
const ease=t=>t*t*(3-2*t)
export const lineZ=(main,platform,x)=>{
  const t=Math.max(0,Math.min(1,(throat[1]-Math.abs(x))/(throat[1]-throat[0])))
  return main+(platformZ[platform]-main)*ease(t)
}
export const trains=[
  ['locomotive-b','carriage-coal','carriage-lumber'],
  ['locomotive-c','carriage-container-blue','carriage-container-blue'],
  ['diesel-a','carriage-tank-large','carriage-tank-large'],
  ['electric-city-a','electric-city-b','electric-city-c'],
  ['locomotive-b','locomotive-passenger-a','locomotive-passenger-a'],
  ['diesel-a','carriage-container-red','carriage-lumber'],
  ['electric-bullet-a','electric-bullet-b','electric-bullet-c'],
  ['locomotive-a','carriage-box','carriage-wood'],
  ['electric-double-a','electric-double-b','electric-double-c'],
  ['diesel-b','carriage-container-green','carriage-tank'],
  ['electric-square-a','electric-square-b','electric-square-c'],
  ['locomotive-c','locomotive-passenger-b','locomotive-passenger-b'],
  ['electric-subway-a','electric-subway-b','electric-subway-c'],
  ['diesel-c','carriage-flatbed','carriage-flatbed-wood'],
  ['diesel-box-a','diesel-box-b','diesel-box-c'],
  ['locomotive-a','carriage-dirt','carriage-coal']
]
// Engine, two in the middle, and the matching rear car.
export const consist=model=>{const [a,b,c]=trains[model];return [a,b,b,c]}
export const steams=model=>/^locomotive-[abc]$/.test(trains[model][0])
export const freight=model=>trains[model][1].startsWith('carriage')
// Trains measure s along their own direction of travel. Before a platform is set
// they are still on the main line, where the platform makes no difference.
export const trainZ=(t,s)=>lineZ(mainZ[t.dir],t.route??0,t.route===undefined?99:s)
export function advance(t,s,distance){
  const steps=Math.ceil(Math.abs(distance)/.2)
  for(let i=0;i<steps;i++){
    const slope=(trainZ(t,s+.04)-trainZ(t,s-.04))/.08
    s+=distance/steps/Math.hypot(1,slope)
  }
  return s
}
// Two movements at one end of the station clash when their paths meet or cross.
const clash=(a,b)=>a.end===b.end&&(a.main===b.main||(platformZ[a.platform]-platformZ[b.platform])*(a.main-b.main)<=0)
const bridgeX=x=>Math.max(-platformEnd+1,Math.min(platformEnd-1,x))
// Waypoints for someone walking to a place on a platform, over the footbridge when needed.
export function walkway(from,to){
  const s=stairs,landing=p=>s.landings[p[2]<-2.3?0:p[2]<4.3?1:2]
  const foot=z=>[s.foot,floorY,z],top=z=>[s.x,s.y,z]
  const a=landing(from),b=landing(to)
  if(from[1]>floorY+.05)return from[0]>s.x+.05?[foot(a),...(a===b?[]:[top(a),top(b),foot(b)]),to]:[top(b),foot(b),to]
  return a===b?[to]:[foot(a),top(a),top(b),foot(b),to]
}
// Streamlined trains that run as expresses.
const fliers=[6,3,10,12]
const closedFor=15,delay=8
// Seconds before a train is due that its side is pointed out.
const notice=14
export const standing=[-5.4,.3,1.7,6.9]
const pace=2.3
export function stroll(p,dt){
  if(p.delay>0){p.delay-=dt;return}
  let left=pace*dt
  while(p.path.length&&left>0){
    const [x,y,z]=p.path[0],[a,b,c]=p.at,d=Math.hypot(x-a,y-b,z-c)
    if(d<=left){p.at=p.path.shift();left-=d}
    else{
      const k=left/d
      p.at=[a+(x-a)*k,b+(y-b)*k,c+(z-c)*k]
      left=0
    }
  }
}

// Where the passengers for a train wait along its platform.
export const spot=(i,count,platform)=>[bridgeX((i-(count-1)/2)*.84),floorY,standing[platform]+(i%2)*.24]
// Passengers leaving the booking hall, and those getting off a train on their way to it.
export const travellers=(count,look)=>Array.from({length:count},(_,i)=>({
  at:[hall[0]+(i%3-1)*.24,floorY,hall[1]],path:[],delay:.3+i*.38,look:look*5+i*3,state:'walk'
}))
export const leavers=(count,platform,look)=>Array.from({length:count},(_,i)=>{
  const from=[(i-2)*1.3,floorY,platformZ[platform]],step=[from[0],floorY,standing[platform]]
  return {at:from,path:[step,...walkway(step,[hall[0],floorY,hall[1]])],delay:.15+i*.28,look:look*3+i*7}
})
export const direct=(people,platform)=>people.forEach((p,i)=>{p.path=walkway(p.at,spot(i,people.length,platform));p.state='walk'})

export class Station {
  constructor(day=1,onEvent=()=>{}){
    this.day=day
    this.onEvent=onEvent
    // Morning shifts open at eight, evening shifts at half past five.
    this.opens=evening(day)?1050:480
    this.goal=Math.min(20,6+day*2)
    this.departed=0
    this.punctual=0
    this.lives=3
    this.elapsed=0
    this.started=false
    this.visitors=[]
    this.trains=Array.from({length:this.goal},(_,id)=>this.order(id))
    const first=this.trains[0]
    first.phase='approach'
    first.s=home
    this.closure=null
    const span=this.trains.at(-1).due,n=1+Math.min(2,Math.floor((day-1)/3))
    this.surprises=Array.from({length:n},(_,i)=>[
      {kind:'closure',reason:(day+i)%2?'ducks':'repairs',at:span*(i+.5)/n},
      {kind:'delay',at:span*(i+.72)/n}
    ]).flat()
  }
  time(seconds=this.elapsed){return timeOfDay(seconds,this.opens)}
  // Seconds a train may overstay before it costs a heart.
  get grace(){return Math.max(9,20-this.day*2)}
  order(id){
    const gap=Math.max(12,21-this.day*2)
    const to=[1,0,2,3,0,1,3,2,1,2,0,3][(id+5*(this.day-1))%12]
    const model=(id+4+7*(this.day-1))%trains.length
    const express=id%5===3
    const due=Math.round((id*gap+(id%3===2?-3:0))/2)*2
    return {
      id,to,express,model:express?fliers[(this.day+id)%fliers.length]:model,dir:places[to].dir,due,leaves:due+(express?17:23),
      phase:'scheduled',s:-36,speed:0,dwell:0,
      people:[],count:express||freight(model)?0:5+(id*7+this.day*3)%5
    }
  }
  get waiting(){return this.trains.filter(t=>['scheduled','approach'].includes(t.phase))}
  get active(){return this.trains.filter(t=>t.phase!=='scheduled'&&t.phase!=='gone')}
  at(platform){return this.trains.find(t=>t.route===platform&&['entering','platform','leaving'].includes(t.phase)&&!t.clear)}
  // Trains to warn about on one side: due soon or already on their way, and not yet signalled in.
  coming(dir){return this.waiting.filter(t=>t.dir===dir&&(t.phase==='approach'||t.due-this.elapsed<=notice))}
  next(dir){return this.trains.find(t=>t.phase==='approach'&&t.dir===dir)}
  routes(){
    // An express holds the points at both ends until it is through.
    return this.trains.filter(t=>t.locked).flatMap(t=>t.express&&t.phase==='entering'?
      [this.movement(t,false),this.movement(t,true)]:[this.movement(t,t.phase==='leaving')])
  }
  movement(t,out){return {end:out?t.dir:-t.dir,main:mainZ[t.dir],platform:t.route??t.platform}}
  busy(t,out){const m=this.movement(t,out);return this.routes().some(r=>clash(r,m))}

  shut(platform){return this.closure?.platform===platform}
  // Something blocks a free platform. Trains expected there need a new one.
  close(reason){
    const free=platformZ.map((_,p)=>p).filter(p=>!this.at(p))
    const wanted=this.waiting.find(t=>free.includes(t.platform))
    const platform=wanted?.platform??free[0]
    if(platform===undefined)return false
    this.closure={platform,reason,until:this.elapsed+closedFor}
    for(const t of this.waiting)if(t.platform===platform){t.platform=undefined;t.moved=true}
    this.onEvent('closed',this.closure)
    return true
  }
  hold(){
    const t=this.trains.find(t=>t.phase==='scheduled'&&!t.express&&!t.delayed&&t.due-this.elapsed>10)
    if(!t)return true
    t.delayed=true
    t.due+=delay
    t.leaves+=delay
    // Keep the timetable in order of arrival.
    this.trains.sort((a,b)=>a.due-b.due||a.id-b.id)
    this.onEvent('delayed',t)
    return true
  }
  surprise(){
    if(this.closure&&this.elapsed>=this.closure.until){
      const opened=this.closure
      this.closure=null
      this.onEvent('opened',opened)
    }
    const next=this.surprises.find(s=>this.elapsed>=s.at)
    if(!next||next.kind==='closure'&&this.closure)return
    if(next.kind==='closure'?this.close(next.reason):this.hold())this.surprises.splice(this.surprises.indexOf(next),1)
  }
  announce(t,platform){
    if(!['scheduled','approach'].includes(t.phase)||t.platform===platform||this.shut(platform))return false
    t.platform=platform
    t.moved=false
    this.started=true
    if(!t.people.length)t.people=travellers(t.count,t.id)
    direct(t.people,platform)
    this.onEvent('announce',t)
    return true
  }
  // Why the home signal cannot be cleared, or an empty string when it can.
  refuseEntry(dir){
    const t=this.next(dir)
    if(!t)return 'No train is waiting at this signal'
    if(t.platform===undefined)return 'Announce a platform for the '+places[t.to].name+' train first'
    if(this.at(t.platform))return 'Platform '+(t.platform+1)+' is still occupied'
    if(this.busy(t,false))return 'Another train is crossing these points'
    if(t.express&&this.busy(t,true))return 'The express needs a clear way out as well'
    return ''
  }
  admit(dir){
    const problem=this.refuseEntry(dir)
    if(problem)return problem
    const t=this.next(dir)
    t.phase='entering'
    t.route=t.platform
    t.locked=true
    this.started=true
    this.onEvent('signal',t)
    return ''
  }
  progress(t){return t.count?t.people.filter(p=>p.state==='in').length/t.count:Math.min(1,t.dwell/5)}
  refuseExit(platform){
    const t=this.at(platform)
    if(!t||t.phase!=='platform')return 'No train is ready at platform '+(platform+1)
    if(this.progress(t)<1)return t.count?'Passengers are still boarding':'Goods are still being loaded'
    if(this.elapsed<t.leaves)return 'Too early to leave'
    if(this.busy(t,true))return 'Another train is crossing these points'
    return ''
  }
  send(platform){
    const problem=this.refuseExit(platform)
    if(problem)return problem
    this.away(this.at(platform))
    return ''
  }
  away(t){
    t.phase='leaving'
    t.locked=true
    this.departed++
    if(!t.late)this.punctual++
    this.onEvent('depart',t)
    if(this.departed===this.goal)this.closing=3
  }
  // The most useful thing to do next, used for the hint line.
  advice(){
    for(let p=0;p<platformZ.length;p++)if(!this.refuseExit(p))return {act:'send',platform:p}
    for(const dir of [1,-1])if(!this.refuseEntry(dir))return {act:'admit',dir}
    const t=this.waiting.find(t=>t.platform===undefined&&t.due-this.elapsed<14)
    return t?{act:'announce',train:t}:null
  }
  drive(t,dt,limit){
    const top=(t.express?6:3.7)+Math.min(this.day*.12,.8),left=limit-t.s
    const wanted=left<.015?0:Math.max(.22,Math.min(top,Math.sqrt(3.6*left)))
    t.speed=wanted>t.speed?Math.min(wanted,t.speed+2.4*dt):wanted
    t.s=Math.min(limit,advance(t,t.s,t.speed*dt))
    return left<.015
  }
  tick(dt){
    if(this.end||!this.started)return
    this.elapsed+=dt
    this.surprise()
    const queue={1:home+length+1.2,[-1]:home+length+1.2}
    for(const t of this.trains){
      t.people.forEach(p=>{
        if(p.state==='in')return
        stroll(p,dt)
        if(!p.path.length&&p.delay<=0)p.state=p.state==='board'?'in':'wait'
      })
      if(t.phase==='scheduled'&&this.elapsed>=t.due-7){
        t.phase='approach'
        t.s=Math.min(t.s,queue[t.dir]-length-1.2)
        this.onEvent('bell',t)
      }
      if(t.phase==='approach'){
        // Trains held at the signal line up behind each other.
        this.drive(t,dt,queue[t.dir]-length-1.2)
        queue[t.dir]=t.s
      }else if(t.phase==='entering'){
        const stopped=this.drive(t,dt,t.express?99:berth)
        queue[t.dir]=Math.min(queue[t.dir],t.s)
        const inside=advance(t,t.s,-length)>-throat[0]
        if(t.express){
          if(inside)this.away(t)
        }else if(inside)t.locked=false
        if(stopped){
          t.phase='platform'
          t.locked=false
          if(t.count)this.visitors.push(...leavers(3+t.id%3,t.route,t.id))
          this.onEvent('arrive',t)
        }
      }else if(t.phase==='platform'){
        t.dwell+=dt
        t.gate=(t.gate??1.2)-dt
        const p=t.gate<=0&&t.people.find(p=>p.state==='wait')
        if(p){
          p.state='board'
          p.path=[[p.at[0],floorY,platformZ[t.route]]]
          t.gate=.3
        }
        if(!t.ready&&this.progress(t)===1&&this.elapsed>=t.leaves){
          t.ready=true
          this.onEvent('ready',t)
        }
      }else if(t.phase==='leaving'){
        this.drive(t,dt,99)
        const tail=advance(t,t.s,-length)
        if(tail>throat[0])t.clear=true
        if(tail>throat[1]+.4)t.locked=false
        if(tail>27)t.phase='gone'
      }
      if(!t.late&&!['leaving','gone'].includes(t.phase)&&this.elapsed>t.leaves+this.grace){
        t.late=true
        this.lives--
        this.onEvent('late',t)
        if(this.lives<=0){this.end='lost';return}
      }
    }
    this.visitors=this.visitors.filter(p=>{stroll(p,dt);return p.path.length})
    if(this.closing){
      this.closing-=dt
      if(this.closing<=0)this.end='won'
    }
  }
}
