// The editor, track renderer and dispatch simulation share the same graph.
export const width=21, height=15, spacing=1.9
// Each grid square has a ground point, two ramp points and a raised point above it.
export const floor=width*height, top=3, rise=.65
export const cell=(x,z,y=0)=>x<0||x>=width||z<0||z>=height?null:y*floor+z*width+x
export const coords=id=>[id%width,Math.floor(id%floor/width)]
export const level=id=>Math.floor(id/floor)
export const location=id=>{
  const [x,z]=coords(id)
  return [(x-10)*spacing,(z-7)*spacing,level(id)*rise]
}
export const valid=id=>Number.isInteger(id)&&id>=0&&id<floor*(top+1)
// Saved layouts store the index, so only append to this list.
export const roster=[
  ['locomotive-b','Red steam engine'],['locomotive-c','Blue steam engine'],['diesel-a','Orange diesel'],
  ['locomotive-a','Green steam engine'],['diesel-b','Red diesel'],['diesel-c','Yellow diesel'],
  ['diesel-box-a','Green diesel'],['electric-city-a','City train'],['electric-bullet-a','Bullet train'],
  ['electric-double-a','Double-decker'],['electric-square-a','Regional train'],['electric-subway-a','Subway train'],
  ['tram-classic','Classic tram'],['tram-modern','Modern tram'],['tram-round','Round tram']
]
export const carriages=[
  ['locomotive-passenger-a','Passenger coach'],['locomotive-passenger-b','Passenger coach with doors'],
  ['carriage-coal','Coal wagon'],['carriage-lumber','Lumber wagon'],['carriage-box','Empty wagon'],
  ['carriage-wood','Timber wagon'],['carriage-dirt','Earth wagon'],
  ['carriage-container-red','Red container'],['carriage-container-blue','Blue container'],['carriage-container-green','Green container'],
  ['carriage-tank-large','Yellow tanker'],['carriage-tank','Red tanker'],
  ['carriage-flatbed','Flat wagon'],['carriage-flatbed-wood','Wooden flat wagon'],
  ['diesel-box-b','Green baggage car'],['diesel-box-c','Green mail car'],
  ['electric-city-b','City coach with doors'],['electric-city-c','City coach'],
  ['electric-bullet-b','Bullet coach with doors'],['electric-bullet-c','Bullet coach'],
  ['electric-double-b','Double-decker coach'],['electric-double-c','Double-decker lounge'],
  ['electric-square-b','Regional coach with doors'],['electric-square-c','Regional coach'],
  ['electric-subway-b','Subway coach'],['electric-subway-c','Subway coach with doors'],
  // Engines facing backwards, for a train with a cab at each end.
  ...roster.slice(0,15).map(([model,name])=>[model,name+' at the rear',true]),
  // Engines facing forwards inside a train. These come from joining two trains.
  ...roster.slice(0,15)
]
export const rearEngine=26, innerEngine=41
export const longest=8, gap=1.58
const adjacent=(a,b)=>{
  const [x,z]=coords(a), [u,v]=coords(b)
  return Math.max(Math.abs(x-u),Math.abs(z-v))===1&&Math.abs(level(a)-level(b))<=1
}

// Use a diagonal and a straight run, with a single bend between the two.
export function route(a,b){
  let [x,z]=coords(a)
  const [u,v]=coords(b), path=[a]
  while(x!==u||z!==v){
    x+=Math.sign(u-x)
    z+=Math.sign(v-z)
    path.push(cell(x,z))
  }
  return path
}

// The points for a new piece of railway. An overpass climbs from the ground and comes
// back down, unless it starts or ends on track that is already raised.
export function plan(kind,a,b){
  const path=route(a%floor,b%floor),last=path.length-1
  if(kind==='raised')return path.map(id=>id+top*floor)
  if(kind!=='overpass')return path.map(id=>id+(level(a)===top?top*floor:0))
  const from=level(a),to=level(b)
  if(from%top||to%top)throw Error('Start and end on level track, not on a ramp')
  const heights=path.map((_,i)=>Math.min(top,from+i,to+last-i))
  if(heights[0]!==from||heights[last]!==to||!heights.includes(top))
    throw Error('Too short for the ramps. Drag across at least '+(from||to?4:7)+' dots')
  return path.map((id,i)=>id+heights[i]*floor)
}

// The one station, with one to four platform lines running west to east. At each end
// they sweep together into a single track, the gate. Everything is counted from the
// middle of platform 1, and the gate lies level with the middle of the platforms.
export const gateway=6
export const rows=[0,1,3,4]
export const gateRow=count=>[0,1,1,2][count-1]
// The last row under the platforms.
const depth=count=>[0,2,3,5][count-1]
export function layout(x,z,count=4){
  const at=(dx,dz)=>cell(x+dx,z+dz),gate=gateRow(count)
  const lines=rows.slice(0,count).map(dz=>[-3,-2,-1,0,1,2,3].map(dx=>at(dx,dz)))
  const ends=[-1,1].map(s=>({gate:at(gateway*s,gate),doors:lines.map(line=>line.at(s<0?0:-1))}))
  const edges=lines.flatMap(line=>line.slice(1).map((id,i)=>[line[i],id]))
  for(const {gate,doors} of ends)for(const door of doors)edges.push([gate,door])
  return {x,z,count,ends,lines,edges,nodes:new Set(edges.flat()),gates:ends.map(e=>e.gate)}
}
// The nearest place where the whole station fits, clear of the river.
export const fit=(x,z,count=4)=>[Math.max(11,Math.min(13,x)),Math.max(2,Math.min(14-depth(count),z))]
// The sweep of points between a gate and a platform. All of them share one key, because
// only one train at a time can use them.
const sweep=(a,b)=>Math.abs(coords(a)[0]-coords(b)[0])>1&&!level(a)&&!level(b)
export const pointsAt=(gate,door)=>'points'+Math.min(coords(gate)[0],coords(door)[0])

export class Network {
  constructor(){
    this.station=null
    this.links=new Map()
    this.signals=new Map()
    this.points=new Map()
    this.stops=new Set()
    this.tunnels=new Set()
    this.engines=new Map()
  }
  neighbors(id){return this.links.get(id)||[]}
  connect(a,b){
    if(!valid(a)||!valid(b)||!adjacent(a,b))throw Error('Invalid connection')
    if(this.neighbors(a).includes(b))return
    this.keepout(a,b)
    this.inspect(a,b)
    this.link(a,b)
  }
  link(a,b){
    for(const [node,other] of [[a,b],[b,a]]){
      const list=this.neighbors(node)
      list.push(other)
      this.links.set(node,list)
      if(list.length>2)this.settle(node,list.length===3?other:this.points.get(node))
    }
  }
  // Whether a point lies under the platforms or the station building.
  covers(id){
    if(!this.station)return false
    const [x,z]=coords(id),dx=x-this.station.x,dz=z-this.station.z
    return Math.abs(dx)<=3&&dz>=-3&&dz<=depth(this.station.count)
  }
  // Whether the points of the station sweep across here. Raised track may pass over them.
  swept(id){
    if(!this.station||level(id)===top)return false
    const [x,z]=coords(id),dx=Math.abs(x-this.station.x),dz=z-this.station.z
    return dx>3&&dx<gateway&&dz>=0&&dz<=rows[this.station.count-1]
  }
  keepout(a,b){
    if(!this.station)return
    for(const id of [a,b]){
      if(this.covers(id))throw Error('The station is in the way here')
      if(this.swept(id))throw Error('Join your track to the west or east end of the station')
    }
  }
  // The player's own tracks at a gate.
  outside(gate){return this.neighbors(gate).filter(id=>!this.station.nodes.has(id))}
  // Change the number of platforms. The gates stay where they are, so the railway stays joined.
  platforms(count){
    const {x,z,count:old}=this.station,to=z+gateRow(old)-gateRow(count)
    if(fit(x,to,count)[1]!==to)throw Error('Move the station away from the edge for more platforms')
    this.settleStation(x,to,count)
  }
  // Build the station, or move it with any trains standing in it.
  settleStation(x,z,count=this.station?.count??4){
    const old=this.station,trains=[],joints=[],kept=[],tunnels=[]
    const plan=layout(x,z,count)
    if(old){
      old.lines.forEach((line,p)=>line.forEach((id,i)=>{
        const e=this.engines.get(id)
        if(!e)return
        if(p>=count)throw Error('Move the train from platform '+(p+1)+' first')
        const to=line.indexOf(e.next)
        trains.push([plan.lines[p][i],to<0?plan.gates[i?1:0]:plan.lines[p][to],e])
      }))
      // Track at a gate that stays put is joined up again afterwards.
      for(const gate of old.gates)if(plan.gates.includes(gate))for(const id of this.outside(gate)){
        joints.push([gate,id,this.points.get(gate)===id,this.points.get(id)])
        for(const map of [this.engines,this.signals])if(map.has(id))kept.push([map,id,map===this.engines?{...map.get(id)}:map.get(id)])
        if(this.tunnels.has(id))tunnels.push(id)
      }
      this.demolish()
    }
    this.station=plan
    for(const id of this.links.keys())if(plan.nodes.has(id)||this.covers(id)||this.swept(id)){
      this.station=null
      throw Error('Clear the track here to make room for the station')
    }
    for(const [a,b] of plan.edges){
      if(!sweep(a,b))this.inspect(a,b)
      this.link(a,b)
    }
    for(const [gate,id] of joints)this.link(gate,id)
    for(const [gate,id,chosen,way] of joints){
      if(chosen)this.settle(gate,id)
      this.settle(id,way)
    }
    for(const [map,id,value] of kept)map.set(id,value)
    tunnels.forEach(id=>this.tunnels.add(id))
    this.stops.clear()
    for(const [id,next,e] of trains)if(this.neighbors(id).includes(next))this.engines.set(id,{...e,next})
  }
  // Whether two trains stand at the same platform, where neither could leave.
  shared(){return !!this.station?.lines.some(line=>line.filter(id=>this.engines.has(id)).length>1)}
  demolish(){
    const {nodes}=this.station
    this.station=null
    for(const id of nodes){
      for(const map of [this.engines,this.signals])map.delete(id)
      this.unlink(id)
    }
  }
  // Track can only pass over other track at full height.
  inspect(a,b){
    const ramp=level(a)!==level(b)
    const message=ramp||level(a)?'Ramps need clear ground. Start further from the other track':'A ramp is in the way here'
    for(const id of [a,b])for(let y=0;y<=top;y++){
      if(y!==level(id)&&Math.abs(y-level(id))<top&&this.links.has(id%floor+y*floor))throw Error(message)
    }
    if(ramp&&(this.tunnels.has(a)||this.tunnels.has(b)))throw Error('Leave a gap between a tunnel and a ramp')
    const [x,z]=coords(a),[u,v]=coords(b)
    if(x===u||z===v)return
    for(let p=0;p<=top;p++)for(let q=0;q<=top;q++)if(this.neighbors(cell(x,v,p)).includes(cell(u,z,q))){
      const crossing=!ramp&&p===q&&p===level(a)
      if(!crossing&&Math.abs(p+q-level(a)-level(b))<2*top-1)throw Error(message)
    }
  }
  lay(a,b,kind='track'){
    const path=plan(kind,a,b)
    for(let i=1;i<path.length;i++)this.connect(path[i-1],path[i])
    if(kind==='tunnel')path.forEach(id=>this.cover(id))
  }
  cover(id){
    if(level(id)||!this.links.has(id))throw Error('Tunnels cover track on the ground')
    if(this.neighbors(id).some(level))throw Error('Leave a gap between a tunnel and a ramp')
    if(this.station?.nodes.has(id))throw Error('Tunnels start outside the station')
    if(this.stops.has(id))throw Error('Move the station before building a tunnel here')
    this.tunnels.add(id)
  }
  turn(id){
    const list=this.exits(id)
    if(list.length)this.points.set(id,list[(list.indexOf(this.points.get(id))+1)%list.length])
  }
  // 1 when a train runs straight on from one track to another, below 0 for a sharp turn back.
  alignment(node,from,to){
    const [x,z]=coords(node),[a,b]=coords(from),[u,v]=coords(to)
    return ((x-a)*(u-x)+(z-b)*(v-z))/Math.hypot(x-a,z-b)/Math.hypot(u-x,v-z)
  }
  // The single track that a switch divides: the one with the smoothest way to all the others.
  // It depends only on the shape, so tapping the arrow never changes it.
  stem(id){
    const gate=this.station?.gates.indexOf(id)??-1
    if(gate>=0)return this.station.ends[gate].doors[0]
    let best=null,score=-Infinity
    for(const n of [...this.neighbors(id)].sort((a,b)=>a-b)){
      const turns=this.neighbors(id).filter(m=>m!==n).map(m=>this.alignment(id,n,m))
      const value=Math.round(100*Math.min(...turns))*1e4+Math.round(100*turns.reduce((a,b)=>a+b))
      if(value>score){best=n;score=value}
    }
    return best
  }
  // Two lines that cross straight over each other need no switch.
  crossing(id){
    const list=this.neighbors(id)
    if(this.station?.nodes.has(id))return false
    return list.length%2===0&&list.every(a=>list.some(b=>this.alignment(id,a,b)>.99))
  }
  // The tracks a switch can send trains to. Three tracks always give two exits.
  exits(id){
    // At a gate the player chooses the way out. The stationmaster sets the points inside.
    if(this.station?.nodes.has(id)){
      const ways=this.station.gates.includes(id)?this.outside(id).sort((a,b)=>a-b):[]
      return ways.length>1?ways:[]
    }
    const list=this.neighbors(id)
    if(list.length<3||this.crossing(id))return []
    const stem=this.stem(id),others=list.filter(n=>n!==stem).sort((a,b)=>a-b)
    if(others.length===2)return others
    const gentle=others.filter(n=>this.alignment(id,stem,n)>-.01)
    return gentle.length>1?gentle:others
  }
  // Keep a wanted exit if the switch has it. Otherwise point it straight on.
  settle(id,wanted){
    const list=this.exits(id)
    if(!list.length)this.points.delete(id)
    else if(list.includes(wanted))this.points.set(id,wanted)
    else{
      const straight=this.straight(id,this.stem(id))
      this.points.set(id,list.includes(straight)?straight:list[0])
    }
  }
  train(id,kind){
    const list=this.neighbors(id)
    if(!list.length)return
    const previous=this.engines.get(id)
    const next=list[(list.indexOf(previous?.next)+1)%list.length]
    this.engines.set(id,{kind,next,cars:previous?.cars??[]})
  }
  // The train standing at a point, including one whose carriages reach it.
  owner(id){
    if(this.engines.has(id))return id
    const [x,z,y]=location(id)
    let best=null,near=.95
    for(const [at,engine] of this.engines)for(const car of vehicles(this,muster(this,at,engine))){
      const d=Math.hypot(car.x-x,car.z-z,car.y-y)
      if(d<near){best=at;near=d}
    }
    return best
  }
  // The closest other train along the rails, no more than a few points away.
  nearby(points,reach,except){
    const seen=new Set(points)
    let edge=[...seen]
    for(let i=0;i<=reach;i++){
      for(const [at,engine] of this.engines){
        if(at!==except&&[...occupied(this,muster(this,at,engine))].some(id=>seen.has(id)))return at
      }
      edge=edge.flatMap(id=>this.neighbors(id)).filter(id=>!seen.has(id))
      edge.forEach(id=>seen.add(id))
    }
    return null
  }
  neighbor(id){
    const train=muster(this,id,this.engines.get(id))
    return this.nearby([...occupied(this,train)].filter(Number.isInteger),2,id)
  }
  // Couple a train to its neighbor and return the point of the engine in front.
  join(id){
    const other=this.neighbor(id)
    if(other===null)return null
    const [mine,theirs]=[id,other].map(at=>vehicles(this,muster(this,at,this.engines.get(at))))
    const nearest=p=>Math.min(...theirs.map(q=>Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y)))
    const [front,back]=nearest(mine[0])<nearest(mine.at(-1))||mine.length===1&&this.leads(other,id)?[other,id]:[id,other]
    const a=this.engines.get(front),b=this.engines.get(back)
    // An engine that ends up last faces backwards, like a train with two cabs.
    const engine=b.kind+(b.cars.length?innerEngine:rearEngine)
    this.engines.set(front,{...a,cars:[...a.cars,engine,...b.cars]})
    this.engines.delete(back)
    return front
  }
  // Whether one train stands ahead of another, in the direction the second one faces.
  leads(front,back){
    const [p,q]=[front,back].map(at=>vehicles(this,muster(this,at,this.engines.get(at)))[0])
    return (p.x-q.x)*Math.sin(q.angle)+(p.z-q.z)*Math.cos(q.angle)>0
  }
  erase(id){
    if(this.engines.delete(id)||this.signals.delete(id)||this.stops.delete(id)||this.tunnels.delete(id))return
    if(this.station?.nodes.has(id))return this.demolish()
    this.unlink(id)
  }
  unlink(id){
    const neighbors=this.neighbors(id)
    for(const n of neighbors){
      const list=this.neighbors(n).filter(x=>x!==id)
      if(list.length)this.links.set(n,list)
      else{
        this.links.delete(n)
        this.signals.delete(n)
        this.stops.delete(n)
        this.tunnels.delete(n)
        this.engines.delete(n)
      }
      this.settle(n,this.points.get(n))
      if(this.engines.get(n)?.next===id)this.engines.get(n).next=list[0]
    }
    this.links.delete(id)
    this.points.delete(id)
  }
  exit(node,from){
    if(this.station?.gates.includes(node))return this.points.has(node)&&this.station.nodes.has(from)?this.points.get(node):this.straight(node,from)
    const preferred=this.points.get(node)
    if(preferred===undefined||preferred===from)return this.straight(node,from)
    // Trains that join from a branch carry on forwards instead of turning back up the other one.
    if(this.alignment(node,from,preferred)>-.01||this.stem(node)===from)return preferred
    return this.straight(node,from)
  }
  // Trains joining from a branch take the straightest track ahead.
  straight(node,from){
    const end=this.station?.ends.find(e=>e.gate===node)
    if(end){
      // Every train that reaches the gate goes into the station. Others go out, if they can.
      const row=id=>Math.abs(coords(id)[1]-coords(node)[1])
      const ahead=this.station.nodes.has(from)?this.outside(node):end.doors
      const away=id=>this.station.nodes.has(from)&&Math.sign(coords(id)[0]-coords(node)[0])!==Math.sign(coords(node)[0]-coords(from)[0])?2:0
      return [...ahead].sort((a,b)=>row(a)+away(a)-row(b)-away(b)||a-b)[0]??from
    }
    const [x,z]=coords(node),[a,b]=coords(from)
    let best=from,score=-Infinity
    for(const n of this.neighbors(node))if(n!==from){
      const [u,v]=coords(n)
      const alignment=((x-a)*(u-x)+(z-b)*(v-z))/Math.hypot(u-x,v-z)
      if(alignment>score || (alignment===score&&n<best)){best=n;score=alignment}
    }
    return best
  }
  serialize(){
    const edges=[]
    for(const [a,list] of this.links)for(const b of list)if(a<b)edges.push([a,b])
    // A fixed order, so that equal railways always give the same text.
    edges.sort((p,q)=>p[0]-q[0]||p[1]-q[1])
    return JSON.stringify({version:1,station:this.station&&[this.station.x,this.station.z,this.station.count],edges:edges.filter(e=>!e.every(id=>this.station?.nodes.has(id))),signals:[...this.signals],points:[...this.points].sort((p,q)=>p[0]-q[0]),
      stops:[...this.stops],tunnels:[...this.tunnels],engines:[...this.engines]})
  }
  static read(json){
    const data=JSON.parse(json)
    const net=new Network()
    if(data?.version!==1)throw Error('Unknown layout')
    for(const key of ['edges','points','signals','stops','engines']){
      if(!Array.isArray(data[key])||data[key].length>width*height*4)throw Error('Invalid layout')
    }
    if(data.station){
      const [x,z,count=4]=data.station
      if(![x,z,count].every(Number.isInteger)||count<1||count>4||fit(x,z,count).join()!==x+','+z)throw Error('Invalid station')
      net.settleStation(x,z,count)
    }
    // The station lays its own track. Older layouts list it as well.
    const own=id=>net.covers(id)||net.swept(id)||!!net.station?.nodes.has(id)
    for(const [a,b] of data.edges)if(!own(a)||!own(b))net.connect(a,b)
    for(const [id,dest] of data.points){
      if(net.neighbors(id).length<3||!net.neighbors(id).includes(dest))throw Error('Invalid switch')
      // Older layouts can hold an arrow that points back along the entry track.
      net.settle(id,dest)
    }
    for(const [id,green] of data.signals){
      if(!net.links.has(id)||typeof green!=='boolean')throw Error('Invalid light')
      net.signals.set(id,green)
    }
    for(const id of data.stops){
      if(!net.links.has(id)||net.station?.nodes.has(id))throw Error('Invalid stop')
      net.stops.add(id)
    }
    const tunnels=data.tunnels??[]
    if(!Array.isArray(tunnels))throw Error('Invalid tunnels')
    for(const id of tunnels)net.cover(id)
    for(const [id,{kind,next,cars=[]}] of data.engines){
      if(!Number.isInteger(kind)||!roster[kind]||!net.neighbors(id).includes(next))throw Error('Invalid train')
      if(!Array.isArray(cars)||cars.length>longest||!cars.every(c=>Number.isInteger(c)&&carriages[c]))throw Error('Invalid carriages')
      net.engines.set(id,{kind,next,cars})
    }
    return net
  }
}

// Ramps stay level beside a junction until they are clear of the other track.
export const joint=(net,id)=>level(id)%top===0&&net.neighbors(id).length>2
function between(net,a,b){
  const y=location(a)[2],w=location(b)[2]
  return y===w||joint(net,a)?y:joint(net,b)?w:(y+w)/2
}
// The height that shapes the curve at a ramp point, nearer to a junction beside it.
function crest(net,id){
  const y=location(id)[2]
  const near=net.neighbors(id).find(n=>level(n)!==level(id)&&joint(net,n))
  return near===undefined?y:y+.275*Math.sign(location(near)[2]-y)
}
// The tracks that shape the curve at a point. Station points count as one straight lead.
function shape(net,id){
  const links=net.neighbors(id),site=net.station
  if(!site?.nodes.has(id))return links.map(n=>location(n))
  const [x,z]=location(id),s=coords(id)[0]<site.x?1:-1
  if(site.gates.includes(id))return [...net.outside(id).map(n=>location(n)),[x+s*spacing,z]]
  return links.map(n=>sweep(id,n)?[x-s*spacing,z]:location(n))
}
// A smooth S from the gate to a platform, leaving along the line outside.
function curve(net,gate,door,t){
  const [u,v]=location(door),s=Math.sign(u-location(gate)[0])
  const out=net.outside(gate)
  let [x,z,y]=location(gate),a=s,b=0
  if(out.length===1){
    const [c,d]=location(out[0])
    a=x+s*spacing-c
    b=z-d
    ;[x,z]=half(net,gate,out[0],0)
    const long=Math.hypot(a,b)||1
    a/=long
    b/=long
  }
  const reach=.38*Math.abs(u-x),f=1-t
  const p=f*f*f,q=3*f*f*t,r=3*f*t*t,w=t*t*t
  return [p*x+q*(x+a*reach)+r*(u-s*reach)+w*u,p*z+q*(z+b*reach)+r*v+w*v,y]
}
// Half of a quadratic bend, from the center of this tile to its boundary.
// Adjacent halves have identical positions and tangents at the boundary.
export function half(net,id,neighbor,t){
  if(sweep(id,neighbor))return net.station.gates.includes(id)?curve(net,id,neighbor,t/2):curve(net,neighbor,id,1-t/2)
  const [x,z,y]=location(id),[u,v]=location(neighbor),end=between(net,id,neighbor)
  const ways=shape(net,id)
  if(ways.length!==2)return [x+(u-x)*t/2,z+(v-z)*t/2,y+(end-y)*t]
  const [a,b]=ways.find(w=>w[0]!==u||w[1]!==v)
  const other=net.neighbors(id).find(n=>n!==neighbor)
  const mid=crest(net,id),start=between(net,id,other)
  const f=(1+t)/2, g=1-f
  return [x+((u-x)*f*f+(a-x)*g*g)/2,z+((v-z)*f*f+(b-z)*g*g)/2,mid+(end-mid)*f*f+(start-mid)*g*g]
}
// A clear place beside the rails for a signal post, and the way its lamps face.
export function roadside(net,id){
  const [x,z]=location(id)
  const ways=net.neighbors(id).map(n=>{
    const [u,v]=sweep(id,n)?half(net,id,n,.5):location(n)
    return Math.atan2(v-z,u-x)
  })
  let best=null,most=-1
  for(let k=0;k<16;k++){
    const angle=ways[0]+Math.PI/2+k*Math.PI/8
    const space=Math.min(Math.PI/2,...ways.map(w=>Math.abs(Math.atan2(Math.sin(angle-w),Math.cos(angle-w)))))
    if(space>most+.001){best=angle;most=space}
  }
  const out=Math.min(1.45,1.02/Math.sin(most))
  return {x:x+out*Math.cos(best),z:z+out*Math.sin(best),facing:ways[0]}
}
export function sample(net,a,b,t){
  return t<=.5?half(net,a,b,t*2):half(net,b,a,(1-t)*2)
}
export function pose(net,train){
  const {at,next,t}=train
  const [x,z,y]=sample(net,at,next,t)
  const [a,b,c]=sample(net,at,next,Math.max(0,t-.002))
  const [u,v,w]=sample(net,at,next,Math.min(1,t+.002))
  return {x,z,y,angle:Math.atan2(u-a,v-b),slope:Math.atan2(w-c,Math.hypot(u-a,v-b))}
}

// Cumulative distance along one segment, sampled at equal steps of t.
const steps=16
function ruler(net,[a,b],cache){
  const key=a*2048+b,known=cache?.get(key)
  if(known)return known
  const marks=[0]
  let last=sample(net,a,b,0)
  for(let i=1;i<=steps;i++){
    const point=sample(net,a,b,i/steps)
    marks.push(marks[i-1]+Math.hypot(point[0]-last[0],point[1]-last[1],point[2]-last[2]))
    last=point
  }
  cache?.set(key,marks)
  return marks
}
function distance(marks,t){
  const i=Math.min(steps-1,Math.floor(t*steps))
  return marks[i]+(marks[i+1]-marks[i])*(t*steps-i)
}
function fraction(marks,d){
  let i=0
  while(i<steps-1&&marks[i+1]<d)i++
  return Math.max(0,Math.min(1,(i+(d-marks[i])/(marks[i+1]-marks[i]))/steps))
}
// Find the point a given distance behind the front of a list of segments.
function behind(net,segments,t,d,cache){
  for(let i=0;i<segments.length;i++){
    const marks=ruler(net,segments[i],cache)
    const front=i?marks[steps]:distance(marks,t)
    if(d<=front||i===segments.length-1)return {i,t:d===0&&!i?t:fraction(marks,front-d)}
    d-=front
  }
}

// Stand a train on the rails with its engine at the chosen point. If the track
// behind is too short it moves forward. Carriages that still do not fit are left off.
export function muster(net,at,{kind,next,cars=[]}){
  const train={at,next,kind,cars,t:0,wait:0,from:null,path:[],backward:false}
  if(!cars.length)return train
  const length=segment=>ruler(net,segment)[steps]
  const seen=new Set([at,next])
  let need=cars.length*gap,room=0
  for(let node=at,from=next;room<need;){
    const previous=net.straight(node,from)
    if(previous===from||seen.has(previous))break
    seen.add(previous)
    train.path.push([previous,node])
    room+=length([previous,node])
    from=node
    node=previous
  }
  const ahead=[[at,next]]
  let reach=length(ahead[0])
  while(room+reach<need){
    const [a,b]=ahead.at(-1),c=net.exit(b,a)
    if(c===a||seen.has(c))break
    seen.add(c)
    ahead.push([b,c])
    reach+=length([b,c])
  }
  train.cars=cars.slice(0,Math.floor((room+reach)/gap+1e-9))
  let shift=Math.max(0,train.cars.length*gap-room)
  train.from=train.path[0]?.[0]??null
  while(shift>0){
    const segment=ahead.shift(),marks=ruler(net,segment)
    train.at=segment[0]
    train.next=segment[1]
    if(shift<=marks[steps]||!ahead.length){train.t=fraction(marks,shift);break}
    shift-=marks[steps]
    train.path.unshift(segment)
  }
  return train
}

// Positions from the engine to the last carriage, whichever end is leading.
export function vehicles(net,train,cache){
  const segments=[[train.at,train.next],...train.path]
  const list=[]
  for(let j=0;j<=train.cars.length;j++){
    const {i,t}=behind(net,segments,train.t,j*gap,cache)
    const [at,next]=segments[i]
    const p=pose(net,{at,next,t})
    if(train.backward){
      p.angle+=Math.PI
      p.slope*=-1
    }
    list.push(p)
  }
  return train.backward?list.reverse():list
}

// At the end of the line the last vehicle becomes the front.
export function reverse(net,train,cache,front=1){
  const {i,t}=behind(net,train.path,front,train.cars.length*gap,cache)
  const [a,b]=train.path[i]
  // An engine on its own turns on the spot, and keeps to the way it now faces.
  train.from=i?train.path[i-1][1]:null
  train.at=b
  train.next=a
  train.t=1-t
  train.path=train.path.slice(0,i).reverse().map(([u,v])=>[v,u])
  train.backward=!train.backward
  train.granted=false
}

// Trains reserve grid points, and the middle of a square when they cross it diagonally.
const clearance=1.35
function crossing(a,b){
  if(sweep(a,b))return pointsAt(a,b)
  const [x,z]=coords(a),[u,v]=coords(b)
  return x!==u&&z!==v?'x'+cell(Math.min(x,u),Math.min(z,v))+'@'+(level(a)+level(b)):null
}
export function occupied(net,train,cache,spare=0){
  const held=new Set()
  const limit=train.cars.length*gap+clearance-spare
  let d=distance(ruler(net,[train.at,train.next],cache),train.t)
  if(d<=limit)held.add(train.at)
  for(const segment of train.path){
    if(d>limit)break
    held.add(crossing(...segment))
    d+=ruler(net,segment,cache)[steps]
    if(d<=limit)held.add(segment[0])
  }
  if(!spare){
    if(train.t>0||train.granted)held.add(crossing(train.at,train.next))
    // A train that has just reversed may already be standing close to the next point.
    const marks=ruler(net,[train.at,train.next],cache)
    if(train.granted||marks[steps]-distance(marks,train.t)<clearance)held.add(train.next)
  }
  held.delete(null)
  return held
}

export class Traffic {
  // Safe trains wait for each other. Otherwise they can crash.
  constructor(net,safe=false){
    this.net=net
    this.safe=safe
    // The signal box of the station, when there is one in use.
    this.box=null
    this.trains=Array.from(net.engines,([at,engine])=>muster(net,at,engine))
    this.rulers=new Map()
    this.visits=0
    this.elapsed=0
    this.crash=false
  }
  // Reserve the next stretch of track, or note which train is in the way.
  reserve(train,held,dt){
    const {net,rulers}=this,{at,next}=train
    const wanted=[next,crossing(at,next)].filter(r=>r!==null)
    const own=occupied(net,train,rulers,ruler(net,[at,next],rulers)[steps])
    const blocker=wanted.some(r=>own.has(r)&&r!==at)?train:
      this.trains.find((other,i)=>other!==train&&wanted.some(r=>held[i].has(r)))
    if(blocker){
      train.blocker=blocker
      train.stuck=(train.stuck??0)+dt
      return false
    }
    train.granted=true
    train.stuck=0
    wanted.forEach(r=>held[this.trains.indexOf(train)].add(r))
    return true
  }
  // When trains wait for each other in a circle, one of them backs away.
  resolve(){
    for(const start of this.trains){
      if(!(start.stuck>1))continue
      const chain=[]
      let train=start
      while(train&&!chain.includes(train)){chain.push(train);train=train.blocker}
      if(!train)continue
      const ring=chain.slice(chain.indexOf(train)).sort((a,b)=>(a.turned??-1)-(b.turned??-1))
      for(const choice of ring)if(this.retreat(choice)){
        for(const other of ring)other.stuck=0
        return
      }
    }
  }
  way(train,node,from){return this.box?.way(train,node,from)??this.net.exit(node,from)}
  retreat(train){
    // A train in the station keeps its place, and the other one makes way.
    return !this.box?.inside(train)&&this.turnBack(train)
  }
  turnBack(train){
    const {net,rulers}=this
    if(train.t>0)train.path.unshift([train.at,train.next])
    else if(!train.path.length){
      const previous=net.straight(train.at,train.next)
      if(previous===train.next)return false
      train.path.push([previous,train.at])
    }
    reverse(net,train,rulers,train.t||1)
    train.turned=this.elapsed
    train.blocker=null
    train.wait=.7
    return true
  }
  // Whether any two trains stand on or right beside the same piece of track.
  crowded(){
    const held=this.trains.map(train=>occupied(this.net,train,this.rulers))
    return this.collides()||held.some((set,i)=>held.slice(0,i).some(other=>[...set].some(r=>other.has(r))))
  }
  // Safe trains may pass closely on tight bends, so only real contact counts.
  collides(){
    const lists=this.trains.map(train=>vehicles(this.net,train,this.rulers))
    const close=(a,b,limit)=>Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)<limit
    return lists.some((list,i)=>{
      if(list.some((a,j)=>list.slice(j+2).some(b=>close(a,b,this.safe?.6:.8))))return true
      return lists.slice(0,i).some(other=>
        close(list[0],other[0],1.08+gap*(list.length+other.length))&&list.some(a=>other.some(b=>close(a,b,this.safe?.7:1.08))))
    })
  }
  tick(dt){
    if(this.crash)return
    this.elapsed+=dt
    this.box?.tick(dt)
    const net=this.net
    const held=this.safe?this.trains.map(train=>occupied(net,train,this.rulers)):null
    for(const train of this.trains){
      train.blocker=null
      train.moving=false
      if(train.wait>0){train.wait-=dt;continue}
      if(train.t===0){
        if(net.signals.get(train.at)===false)continue
        if(train.from!==null)train.next=this.way(train,train.at,train.from)
        else if(net.exits(train.at).includes(train.next))train.next=net.points.get(train.at)
        if(this.box?.holds(train))continue
      }
      if(this.safe&&!train.granted&&!this.reserve(train,held,dt))continue
      train.moving=true
      const {at,next,t}=train
      const [x,z,y]=sample(net,at,next,t)
      const [u,v,w]=sample(net,at,next,t+.001)
      train.t+=dt*2.35*.001/Math.max(.0006,Math.hypot(u-x,v-z,w-y))
      if(train.t>=1){
        train.t=0
        train.granted=false
        train.from=at
        train.at=next
        train.next=this.way(train,next,at)
        train.path.unshift([at,next])
        train.path.length=Math.min(train.path.length,train.cars.length*2+2)
        const end=train.next===at
        if(end){
          reverse(net,train,this.rulers)
          train.turned=this.elapsed
        }
        if(net.stops.has(next)){this.visits++;train.wait=2}
        else if(end)train.wait=.7
      }
    }
    if(this.safe)this.resolve()
    // Trains that wait for each other hardly ever touch, so looking now and then is enough.
    this.looked=((this.looked??0)+1)%4
    if(!this.safe||!this.looked)this.crash=this.collides()
  }
}
