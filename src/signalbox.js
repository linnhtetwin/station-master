import {coords,occupied,pointsAt,vehicles,roster,carriages,spacing} from './network.js'
import {platformZ,floorY,spot,stroll,travellers,leavers,direct,timeOfDay} from './station.js'

// The stationmaster's side of Free build. Trains run by themselves out on the line,
// stop at the gates of the station, and need a platform, a signal and a whistle.
export const sides=['west','east']
const pace=2.35
const goods=car=>/^carriage|^diesel-box-[bc]/.test(carriages[car][0])
const coach=car=>!carriages[car][2]&&!goods(car)&&!/^(locomotive|diesel)-[abc]$|^diesel-box-a$/.test(carriages[car][0])
export const title=t=>roster[t.kind][1].replace(/ engine$/,'')

export class Signalbox {
  constructor(sim,onEvent=()=>{}){
    this.sim=sim
    this.net=sim.net
    this.site=sim.net.station
    this.platforms=this.site.lines.map((_,p)=>p)
    this.onEvent=onEvent
    this.opens=480
    this.elapsed=0
    this.departed=0
    this.visitors=[]
    this.auto=false
    this.wait=this.look=0
    sim.box=this
    sim.trains.forEach((t,id)=>{
      t.id=id
      t.trip=0
      t.phase='line'
      t.people=[]
      const coaches=t.cars.filter(coach).length,own=/^(electric|tram)/.test(roster[t.kind][0])
      t.goods=!coaches&&t.cars.some(goods)
      t.count=Math.min(9,coaches*2+(own||coaches?2:0))
      const p=this.line(t.at)
      if(p>=0){
        // Trains that start at a platform have their passengers waiting beside them.
        t.phase='entering'
        t.platform=p
        t.people=travellers(t.count,id)
        t.people.forEach((one,i)=>Object.assign(one,{at:spot(i,t.count,p),delay:0,state:'wait'}))
      }
    })
    this.survey()
  }
  time(seconds=this.elapsed){return timeOfDay(seconds,this.opens)}
  line(id){return this.site.lines.findIndex(line=>line.includes(id))}
  // The track a train stands on, worked out again only when it has moved.
  held(t){
    const key=[t.at,t.next,t.t,!!t.granted,t.backward].join()
    if(t.spot!==key){t.spot=key;t.standing=occupied(this.net,t,this.sim.rulers)}
    return t.standing
  }
  inside(t){return ['entering','leaving'].includes(t.phase)||this.touches(t)}
  // Whether any of a train stands in the station or on its points.
  touches(t){return [...this.held(t)].some(id=>this.site.nodes.has(id)||this.site.ends.some(e=>pointsAt(e.gate,e.doors[0])===id))}
  // The end a train is coming in from, or -1.
  inbound({at,next}){
    return this.site.ends.findIndex(({gate,doors})=>next===gate&&!doors.includes(at)||at===gate&&doors.includes(next))
  }
  // 1 for a train facing east, -1 for west.
  heading({at,next}){return Math.sign(coords(next)[0]-coords(at)[0])}
  way(t,node,from){
    if(t.phase==='entering')for(const {gate,doors} of this.site.ends)if(node===gate&&!doors.includes(from))return doors[t.platform]
    return null
  }
  // Called when a train reaches a point. True keeps it there.
  holds(t){
    if(t.phase==='leaving')return false
    const side=this.inbound(t)
    if(side>=0){
      if(t.phase==='entering')return false
      if(t.phase!=='held'){
        t.phase='held'
        t.side=side
        t.due=this.elapsed
        this.onEvent('bell',t)
      }
      return true
    }
    const p=this.line(t.at)
    if(p<0)return false
    // Stop with the middle of the train near the middle of the platform, and draw a long
    // train forward so that its tail is clear of the points.
    const stop=Math.min(3,Math.max(Math.round(t.cars.length*.79/spacing),Math.ceil((t.cars.length*1.58+1.35)/spacing)-3))
    if(t.phase!=='platform'&&(coords(t.at)[0]-this.site.x)*this.heading(t)<stop)return false
    if(t.phase!=='platform'){
      t.phase='platform'
      t.platform=p
      t.dwell=0
      t.gate=1.2
      t.ready=false
      if(t.count)this.visitors.push(...leavers(2+t.id%3,p,t.id+t.trip))
      this.onEvent('arrive',t)
    }
    return true
  }
  // Look ahead along the line from each train to see when it will be at the gate.
  survey(){
    for(const t of this.sim.trains)if(t.phase==='line'){
      let {at,next}=t,left=-t.t*spacing
      t.due=Infinity
      t.side=-1
      for(let i=0;i<600;i++){
        const side=this.inbound({at,next})
        if(side>=0){t.side=side;t.due=this.elapsed+Math.max(0,left)/pace;break}
        const [x,z]=coords(at),[u,v]=coords(next)
        left+=Math.hypot(u-x,v-z)*spacing
        ;[at,next]=[next,this.net.exit(next,at)]
      }
    }
  }
  // Trains that still need to be let in, in order of arrival.
  get waiting(){
    return this.sim.trains.filter(t=>t.phase==='held'||t.phase==='line'&&t.due<Infinity).sort((a,b)=>(b.phase==='held')-(a.phase==='held')||a.due-b.due||a.id-b.id)
  }
  get people(){return [...this.visitors,...this.sim.trains.flatMap(t=>t.people)]}
  at(p){
    return this.sim.trains.find(t=>t.platform===p&&['entering','platform','leaving'].includes(t.phase)&&!(t.phase==='leaving'&&!this.on(t,p)))??
      this.sim.trains.find(t=>this.on(t,p))
  }
  on(t,p){const held=this.held(t);return this.site.lines[p].some(id=>held.has(id))}
  next(side){
    const list=this.waiting.filter(t=>t.phase==='held'&&t.side===side)
    return list.find(t=>t.platform!==undefined&&!this.at(t.platform))??list[0]
  }
  // The gate and points at one end. One train at a time can use them.
  throat(side){const {gate,doors}=this.site.ends[side];return [gate,pointsAt(gate,doors[0])]}
  // Another train standing on these points, or already signalled over them.
  clash(points,t){
    return this.sim.trains.find(u=>{
      if(u===t)return false
      const held=new Set(this.held(u))
      if(u.phase==='entering'&&u.route||u.phase==='leaving')this.throat(u.side).forEach(id=>held.add(id))
      return points.some(id=>held.has(id))
    })
  }
  green(side){return this.sim.trains.some(t=>t.phase==='entering'&&t.route&&t.side===side)}
  announce(t,p){
    if(!['line','held'].includes(t.phase))return 'That train is already signalled in'
    if(t.platform===p)return ''
    t.platform=p
    if(!t.people.length)t.people=travellers(t.count,t.id+t.trip*7)
    direct(t.people,p)
    this.onEvent('announce',t)
    return ''
  }
  refuseEntry(side){
    const t=this.next(side)
    if(!t)return 'No train is waiting at this signal'
    if(t.platform===undefined)return 'Choose a platform for the '+title(t)+' first'
    if(this.at(t.platform))return 'Platform '+(t.platform+1)+' is still occupied'
    if(this.clash(this.throat(side),t))return 'Another train is crossing these points'
    return ''
  }
  admit(side){
    const problem=this.refuseEntry(side)
    if(problem)return problem
    const t=this.next(side)
    t.phase='entering'
    t.route=true
    this.onEvent('signal',t)
    return ''
  }
  progress(t){return t.count?t.people.filter(p=>p.state==='in').length/t.count:Math.min(1,t.dwell/3)}
  // Trains leave forwards, or back the way they came when the line ends here.
  exit(t){
    const ahead=this.heading(t)>0?1:0
    for(const side of [ahead,1-ahead]){
      const {gate,doors}=this.site.ends[side],out=this.net.exit(gate,doors[0])
      if(out!==doors[0])return {side,out,back:side!==ahead}
    }
    return null
  }
  refuseExit(p){
    const t=this.at(p)
    if(t?.phase!=='platform')return 'No train is ready at platform '+(p+1)
    if(this.progress(t)<1)return t.count?'Passengers are still boarding':'Goods are still being loaded'
    const way=this.exit(t)
    if(!way)return 'Lay track from the west or east end of the station first'
    const other=this.clash([...this.throat(way.side),way.out],t)
    if(!other)return ''
    if(other.phase!=='held')return 'Another train is crossing these points'
    // With every platform full, the train outside backs away to make room.
    return this.platforms.some(q=>!this.at(q))?'Let in the '+title(other)+' waiting on that line first':''
  }
  send(p){
    const problem=this.refuseExit(p)
    if(problem)return problem
    const t=this.at(p),{side,back}=this.exit(t)
    if(back)this.sim.turnBack(t)
    t.phase='leaving'
    t.side=side
    t.wait=0
    this.departed++
    this.onEvent('depart',t)
    return ''
  }
  // A departing train can meet one that has come up to the gate. That one backs away.
  clear(){
    for(const t of this.sim.trains)if(t.phase==='leaving'&&t.stuck>1.5){
      const seen=new Set()
      let other=t
      while(other&&!seen.has(other)){seen.add(other);other=other.phase==='held'?null:other.blocker}
      const held=[...seen].at(-1)
      if(held.phase!=='held')continue
      held.phase='line'
      held.wait=0
      if(this.sim.turnBack(held))t.stuck=0
    }
  }
  // The most useful thing to do next, used for the hint line and the assistant.
  advice(){
    for(const p of this.platforms)if(!this.refuseExit(p))return {act:'send',platform:p}
    for(const side of [0,1])if(!this.refuseEntry(side))return {act:'admit',side}
    const t=this.waiting.find(t=>t.platform===undefined&&(t.phase==='held'||t.due-this.elapsed<12))
    return t?{act:'announce',train:t}:null
  }
  // Runs the desk while the stationmaster rides along.
  assist(dt){
    if((this.wait-=dt)>0)return
    this.wait=.5
    const a=this.advice()
    if(a?.act==='send')this.send(a.platform)
    else if(a?.act==='admit')this.admit(a.side)
    for(const t of this.waiting){
      const stuck=t.phase==='held'&&(t.platform===undefined||this.at(t.platform))
      if(!stuck&&(t.platform!==undefined||t.due-this.elapsed>12))continue
      // A train at the signal comes before the ones still out on the line.
      const taken=this.waiting.filter(u=>u!==t&&(u.phase==='held'||t.phase!=='held')).map(u=>u.platform)
      const free=this.platforms.findIndex(p=>!this.at(p)&&!taken.includes(p))
      if(free>=0)this.announce(t,free)
    }
  }
  tick(dt){
    this.elapsed+=dt
    this.clear()
    if((this.look-=dt)<=0){this.look=.25;this.survey()}
    for(const t of this.sim.trains){
      for(const p of t.people){
        if(p.state==='in')continue
        stroll(p,dt)
        if(!p.path.length&&p.delay<=0)p.state=p.state==='board'?'in':'wait'
      }
      if(t.phase==='platform'){
        t.dwell+=dt
        t.gate-=dt
        const p=t.gate<=0&&t.people.find(p=>p.state==='wait')
        if(p){
          p.state='board'
          p.path=[[p.at[0],floorY,platformZ[t.platform]]]
          t.gate=.3
        }
        if(!t.ready&&this.progress(t)===1){
          t.ready=true
          this.onEvent('ready',t)
        }
      }else if(t.phase==='entering'&&t.route){
        // The points are free again once the whole train has passed them.
        const held=this.held(t)
        if(this.line(t.at)>=0&&!this.throat(t.side).some(id=>held.has(id)))t.route=false
      }else if(t.phase==='leaving'){
        if(!this.site.nodes.has(t.at)&&!this.touches(t)){
          t.phase='line'
          t.platform=undefined
          t.people=[]
          t.trip++
          this.look=0
        }
      }
    }
    this.visitors=this.visitors.filter(p=>{stroll(p,dt);return p.path.length})
    if(this.auto)this.assist(dt)
  }
  // Each train's outline in station columns and rows, for the diagram.
  outline(t){
    return vehicles(this.net,t,this.sim.rulers).map(({x,z})=>[x/spacing+10-this.site.x,z/spacing+7-this.site.z])
  }
}
