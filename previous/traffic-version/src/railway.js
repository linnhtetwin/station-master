export const stations = ['Maple', 'Lakeside', 'Sunhill']
export const signs = ['circle','square','triangle']
export const stop = -8.5
export const points = [.6, 3.8]
export const siding = -8
export const stationZ = [-7,0,7]
const ease = t => t*t*(3-2*t)
const approach = x => x < -13 ? 6.6 : x > -4 ? 0 : 6.6 * (1-ease((x+13)/9))
export const incoming = (lane,x) => (lane ? 1 : -1)*approach(x)
export const shortcut = (lane,x) => {
  if (x <= siding) return incoming(lane,x)
  if (x >= 9) return lane ? 7 : -7
  const t = (x-siding)/(9-siding)
  return (lane?1:-1)*(approach(siding)+(7-approach(siding))*ease(t)-17*t*(1-t)**4)
}
export function outgoing(dest,x) {
  if (dest===1) return 0
  const a = points[dest===0?0:1]
  return stationZ[dest]*ease(Math.max(0,Math.min(1,(x-a)/(dest===0?8.4:6.7))))
}
export function position(train,x) {
  if (train.express) return shortcut(train.lane,x)
  return x < -4 ? incoming(train.lane,x) : outgoing(train.route ?? 1,x)
}
export const trains = [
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
export const steams = train => /^locomotive-[abc]$/.test(trains[train.model][0])
export function advanceX(train,x,distance) {
  const steps = Math.ceil(Math.abs(distance)/.2)
  for(let i=0;i<steps;i++) {
    const slope=(position(train,x+.04)-position(train,x-.04))/.08
    x+=distance/steps/Math.hypot(1,slope)
  }
  return x
}

export class Railway {
  constructor(day=1, onEvent=()=>{},built=[false,false]) {
    this.day=day
    this.onEvent=onEvent
    this.goal=8+day*2
    this.delivered=0
    this.lives=3
    this.elapsed=0
    this.started=false
    this.lights=[false,false]
    this.clearing=[0,0]
    this.switches=[true,false,false,false]
    this.built=[...built]
    this.active=[]
    this.next=[0,1]
    this.arrival=[Infinity,Infinity]
    this.spawn(0,true)
    this.spawn(1,true)
  }
  order(id) {
    const seq=[0,1,2,0,2,1,1,0,2,1,0,2,2,1,0,1,2,0,0,1]
    return {id,lane:id%2,target:seq[(id+3*(this.day-1))%seq.length],model:(id+7*(this.day-1))%trains.length}
  }
  spawn(lane,initial=false) {
    const train={...this.order(this.next[lane]),x:initial?stop:-24, speed:0,wait:0, released:false}
    this.active.push(train)
    this.arrival[lane]=Infinity
    this.next[lane]+=2
  }
  signal(lane) {
    if(this.clearing[lane]>0)return
    this.lights[lane]=!this.lights[lane]
    if(this.lights[lane]) this.started=true
    this.onEvent('signal',lane)
  }
  flip(i) {
    this.switches[i]=!this.switches[i]
    this.onEvent('flip',i)
  }
  canBuild(lane) {
    return !this.active.some(t=>t.lane===lane && t.express && !t.done)
  }
  build(lane) {
    if(!this.canBuild(lane)) return false
    this.built[lane]=!this.built[lane]
    this.switches[2+lane]=this.built[lane]
    return true
  }
  finish(t,result) {
    if(t.done) return
    t.done=true
    if(result==='delivered') this.delivered++
    else this.lives--
    this.onEvent(result,t)
    if(!t.released) this.arrival[t.lane]=this.elapsed+2
    if(this.delivered>=this.goal) this.end='won'
    if(this.lives<=0) this.end='lost'
  }
  tick(dt) {
    if(this.end || !this.started) return
    this.elapsed+=dt
    this.clearing=this.clearing.map((s,i)=>{
      if(s>0 && s<=dt)this.onEvent('reset',i)
      return Math.max(0,s-dt)
    })
    for(let i=0;i<2;i++) if(this.elapsed>=this.arrival[i]) this.spawn(i)
    for(const t of this.active) {
      const atSignal=t.x>=stop && !t.released
      if(atSignal && !this.lights[t.lane]) {
        t.speed=0
        t.wait+=dt
        if(t.wait>this.patience) {
          this.finish(t,'late')
          t.remove=true
        }
        continue
      }
      if(atSignal) {
        t.released=true
        this.lights[t.lane]=false
        this.clearing[t.lane]=2.25
        this.arrival[t.lane]=this.elapsed+Math.max(1,4.5-.5*this.day)
        this.onEvent('release',t)
      }
      t.speed=Math.min(t.speed+dt*2.7, 2.65+Math.min(this.day*.18,.9))
      t.x=advanceX(t,t.x,t.speed*dt)
      if(!t.released && t.x>=stop) t.x=stop
      if(t.x>=siding && t.express===undefined) {
        t.express=this.built[t.lane] && this.switches[t.lane+2]
        if(t.express) t.route=t.lane*2
      }
      if(t.x>=points[0] && t.main===undefined && !t.express) {
        t.main=!this.switches[0]
        if(!t.main) t.route=0
      }
      if(t.main && t.x>=points[1] && t.route===undefined) t.route=this.switches[1]?2:1
      if(t.x>=12 && !t.done) this.finish(t,t.route===t.target?'delivered':'wrong')
    }
    const live=this.active.filter(t=>t.released && !t.done)
    for(let i=0;i<live.length;i++) for(const b of live.slice(i+1)) {
      const a=live[i]
      if(Math.abs(a.x-b.x)>6.5 || a.done || b.done) continue
      const occupied=t=>Array.from({length:9},(_,j)=>{
        const x=advanceX(t,t.x,-j*.65)
        return [x,position(t,x)]
      })
      const rear=occupied(b)
      if(occupied(a).some(([x,z])=>rear.some(([u,v])=>Math.hypot(x-u,z-v)<.9))) {
        this.finish(a,'crash')
        a.remove=true
        b.done=true
        b.remove=true
      }
    }
    this.active=this.active.filter(t=>!t.remove && t.x<29)
  }
  get patience() {return Math.max(16,36-this.day*3)}
}
