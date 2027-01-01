import * as T from 'three'
import {model,mesh,box,cylinder,bake,rock,landscape} from './objects.js'
import {strip,water,stationHouse} from './valley.js'
import {Dressing} from './dressing.js'
import {Crowd} from './crowd.js'
import {yardSign} from './signs.js'
import {platformZ} from './station.js'
import {Network,cell,coords,width,height,fit,layout,spacing,location,level,floor,top,plan,roadside,half,joint,sample,roster,carriages,muster,vehicles} from './network.js'

function scenery(scene){
  const terrain=new T.Group()
  water(terrain)
  bake(terrain)
  terrain.position.x=-6
  scene.add(terrain)
  const grass=new T.Group()
  let seed=451
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<5200;i++){
    const x=random()*70-35,z=random()*58-29
    if(Math.abs(x+7.8-1.18*Math.sin(z*.43)-.05*z)<2.12)continue
    const size=random()*.78+.17
    box(grass,random()<.5?0x92cf65:0xa1d96d,x,.006,z,size,.004,size*.72)
    if(random()<.14){
      for(let j=0;j<3;j++)box(grass,random()<.85?0x78b94a:0xfff4aa,x+random()*.3,.036,z+random()*.2,.07,.055,.07)
    }
    if(Math.abs(x)<20.4&&Math.abs(z)<15.3)continue
    if(Math.abs(z+17)<1.6&&x>2&&x<17)continue
    if(random()>.4)continue
    const s=random()*.74+.53
    if(random()<.16)rock(grass,0xb7b399,x,.19,z,s*.68,s*.53,s*.72,x)
    else{
      cylinder(grass,0x845137,x,.4*s,z,.1*s,.14*s,s).userData.solid=true
      const c=[0x217958,0x258558,0x429a48,0x49a05e][i%4]
      for(let j=0;j<3;j++)cylinder(grass,c,x,(1+j*.47)*s,z,.04*s,(.76-j*.11)*s,1.26*s).userData.solid=true
    }
  }
  for(const [i,n] of [...'kgmb'].entries())
    model(grass,'building-type-'+n,4+i*3,0,-17,1.46,0,[0xf37442,0x459eba,0xea5640,0xffb741][i])
  model(grass,'water-tower',16,0,-17,1.46)
  return landscape(grass,scene)
}

// Join matching points across neighboring cross-sections of a track. Each point
// of the profile is [offset from the centerline, height above the rails].
function shell(root,color,pts,profile,flip=false){
  const vertices=[],faces=[],n=typeof profile==='function'?profile(pts[0]).length:profile.length
  pts.forEach((p,i)=>{
    const [x,z,angle,lift]=p
    for(const [w,y] of typeof profile==='function'?profile(p):profile)
      vertices.push(x-w*Math.sin(angle),y+lift,z+w*Math.cos(angle))
    if(i)for(let k=1;k<n;k++){
      const a=(i-1)*n+k-1,b=i*n+k-1
      faces.push(...flip?[a,b,a+1,a+1,b,b+1]:[a,a+1,b,a+1,b+1,b])
    }
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return mesh(root,geo,color,0,0,0)
}
const stone=0xc4beb0,pale=0xf3eee1,steel=0xd9573b
const hill=[[-1.02,-.02],[-.95,.72],[-.62,1.38],[0,1.68],[.62,1.38],[.95,.72],[1.02,-.02]]
const bore=[[-.6,-.02],[-.6,.72],[-.42,1.24],[0,1.42],[.42,1.24],[.6,.72],[.6,-.02]]
// A stone ring around a tunnel mouth, facing along the track.
function portal(root,[x,z,angle,lift],way){
  const rim=hill.map(([w,y])=>[w*1.1,y*1.07])
  const slab=[-.16,.05].map(d=>[x+way*d*Math.cos(angle),z+way*d*Math.sin(angle),angle,lift])
  shell(root,stone,slab,rim)
  shell(root,0xa9a294,slab,bore)
  const face=slab[1],vertices=[],faces=[]
  rim.forEach(([w,y],k)=>{
    for(const [a,b] of [[w,y],bore[k]])vertices.push(face[0]-a*Math.sin(angle),b+lift,face[1]+a*Math.cos(angle))
    if(k)faces.push(2*k-2,2*k-1,2*k,2*k-1,2*k+1,2*k)
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  mesh(root,geo,pale,0,0,0)
}

// Tracks around one half of a tile that its walls must leave open. The line itself
// and the bends it runs into are left out.
function around(net,id,next){
  const own=new Set()
  for(let [a,b] of [[id,next],[next,id]]){
    for(let i=0;i<3;i++){
      own.add(a+','+b)
      if(net.neighbors(a).length!==2)break
      const back=net.neighbors(a).find(n=>n!==b)
      own.add(a+','+back)
      own.add(back+','+a)
      b=a
      a=back
    }
  }
  const [x,z]=[id%width,Math.floor(id%floor/width)],lines=[]
  for(let u=x-1;u<=x+1;u++)for(let v=z-1;v<=z+1;v++)for(let y=0;y<=top;y++){
    const at=cell(u,v,y)
    if(at!==null)for(const n of net.neighbors(at))if(!own.has(at+','+n))
      lines.push(Array.from({length:9},(_,i)=>half(net,at,n,i/8)))
  }
  return lines
}
const inside=(lines,x,z,y)=>lines.some(line=>line.some((p,i)=>{
  if(!i||Math.abs(p[2]-y)>.6)return false
  const [a,b]=line[i-1],dx=p[0]-a,dz=p[1]-b
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(x-a-t*dx,z-b-t*dz)<.84
}))
// The stretches of one side of a track that stay clear of every other track.
function edges(net,id,next,side,lines){
  const [x,z,base]=location(id),runs=[]
  let run=null
  for(let i=0;i<=48;i++){
    const [a,b,c]=half(net,id,next,i/48),[u,v]=half(net,id,next,i/48+.001)
    const angle=Math.atan2(v-b,u-a)
    if(inside(lines,a-.86*side*Math.sin(angle),b+.86*side*Math.cos(angle),c))run=null
    else{
      if(!run)runs.push(run=[])
      run.push([a-x,b-z,angle,c-base])
    }
  }
  return runs.filter(r=>r.length>1)
}

const onRiver=(x,z)=>Math.abs(x+7.8-1.18*Math.sin(z*.43)-.05*z)<2.25
function rails(g,pts,lift){
  strip(g,0x6f5849,pts,-.72,.72,.024+lift)
  strip(g,0xb6ad99,pts,-.66,.66,.04+lift)
  for(const side of [-.32,.32]){
    strip(g,0x384253,pts,side-.078,side+.078,.143+lift)
    strip(g,0xbfc3c8,pts,side-.041,side+.027,.154+lift)
  }
}
// The points of the station: one long curve from each gate to every platform.
function sweeps(net){
  const g=new T.Group(),{ends}=net.station,steps=72
  let layer=0
  for(const {gate,doors} of ends){
    const lines=doors.map(door=>Array.from({length:steps+1},(_,i)=>{
      const [x,z]=sample(net,gate,door,i/steps),[a,b]=sample(net,gate,door,Math.max(0,i/steps-.002)),[c,d]=sample(net,gate,door,Math.min(1,i/steps+.002))
      return [x,z,Math.atan2(d-b,c-a)]
    }))
    const flat=lines.map(line=>line.map(([x,z])=>[x,z,0]))
    for(const [k,pts] of lines.entries()){
      const others=flat.filter((_,j)=>j!==k),lift=.0013*layer++
      let distance=.2
      pts.forEach(([x,z,angle],i)=>{
        if(i)distance+=Math.hypot(x-pts[i-1][0],z-pts[i-1][1])
        if(distance<.39)return
        distance-=.39
        box(g,0x905436,x,.089+lift,z,.178,.095,1.23,-angle)
        if(onRiver(x,z))for(const s of [-.8,.8])if(!inside(others,x-s*1.075*Math.sin(angle),z+s*1.075*Math.cos(angle),0))
          box(g,0xb44d30,x-s*Math.sin(angle),.14,z+s*Math.cos(angle),.078,.39,.075,-angle)
      })
      // A timber deck and rails where the curve crosses the river.
      const deck=pts.filter(([x,z])=>onRiver(x,z))
      if(deck.length>1){
        strip(g,0x885538,deck,-.85,.85,.016+lift)
        for(const s of [-1,1]){
          let run=[]
          const close=()=>{if(run.length>1)strip(g,0xe2763d,run,.8*s-.047,.8*s+.047,.32+lift);run=[]}
          for(const p of deck){
            if(inside(others,p[0]-.86*s*Math.sin(p[2]),p[1]+.86*s*Math.cos(p[2]),0))close()
            else run.push(p)
          }
          close()
        }
      }
      rails(g,pts,lift)
    }
  }
  return bake(g)
}

// One reusable mesh for each local arrangement of rails around a grid point.
function tile(net,id,river,below,above){
  const g=new T.Group(),[x,z,base]=location(id),own=level(id)
  const covered=net.tunnels.has(id),[col]=coords(id)
  for(const [j,next] of net.neighbors(id).entries()){
    // Station points have a mesh of their own.
    if(Math.abs(coords(next)[0]-col)>1)continue
    const pts=[]
    const raised=own||level(next)&&!joint(net,id)
    // Low ramps are solid banks. Higher ones stand on pillars.
    const solid=raised&&own<2&&!river
    const bridge=river&&!raised
    const lines=raised||bridge?around(net,id,next):[]
    let distance=.04
    for(let i=0;i<=16;i++){
      const [a,b,c]=half(net,id,next,i/16),[u,v]=half(net,id,next,i/16+.001)
      const angle=Math.atan2(v-b,u-a),y=c-base
      if(i)distance+=Math.hypot(a-x-pts[i-1][0],b-z-pts[i-1][1])
      pts.push([a-x,b-z,angle,y])
      if(distance>.26){
        box(g,0x905436,a-x,.089+y,b-z,.178,.095,1.23,-angle)
        if(bridge)for(const side of [-.8,.8]){
          if(inside(lines,a-side*1.075*Math.sin(angle),b+side*1.075*Math.cos(angle),c))continue
          box(g,0xb44d30,a-x-side*Math.sin(angle),.14,b-z+side*Math.cos(angle),.078,.39,.075,-angle)
        }
        distance-=.39
      }
    }
    const lift=.001*j
    if(bridge){
      strip(g,0x885538,pts,-.85,.85,.016+lift)
      for(const side of [-1,1])for(const run of edges(net,id,next,side,lines))strip(g,0xe2763d,run,.8*side-.047,.8*side+.047,.32+lift)
    }
    if(raised){
      const foot=p=>solid?-(base+p[3])-.02:-.24
      strip(g,stone,pts,-.86,.86,.016+lift)
      if(!solid)strip(g,0x9d978b,pts,-.86,.86,-.24)
      const walls=[-1,1].map(s=>edges(net,id,next,s,lines))
      const open=walls.some(runs=>runs.length!==1||runs[0].length<49)
      for(const [i,s] of [-1,1].entries()){
        shell(g,stone,pts,p=>[[.86*s,foot(p)],[.86*s,.03]],s>0)
        for(const run of walls[i])shell(g,pale,run,[[.86*s,.02],[.88*s,.2],[.78*s,.2],[.78*s,.02]],s>0)
      }
      const [a,b,angle,y]=pts[16]
      if(solid&&level(next)===2)box(g,stone,a,y-(base+y)/2-.05,b,.08,base+y,1.72,-angle)
      if(river&&own===top&&!open){
        for(const s of [-1,1]){
          shell(g,steel,pts,[[.84*s,1.52],[.94*s,1.52],[.94*s,1.64],[.84*s,1.64],[.84*s,1.52]])
          for(const i of [0,8,16])box(g,steel,pts[i][0]-.89*s*Math.sin(pts[i][2]),pts[i][3]+.8,pts[i][1]+.89*s*Math.cos(pts[i][2]),.09,1.5,.09,-pts[i][2])
        }
        box(g,steel,pts[8][0],pts[8][3]+1.62,pts[8][1],.08,.08,1.78,-pts[8][2])
      }
    }
    rails(g,pts,lift)
    if(covered){
      shell(g,0x7cc052,pts,hill)
      shell(g,0x6b6259,pts,bore)
      if(!net.tunnels.has(next))portal(g,pts[16],1)
      if(net.neighbors(id).length===1)portal(g,pts[0],-1)
    }
  }
  if(covered&&!above&&(id%floor)%2){
    cylinder(g,0x845137,.12,1.72,.2,.05,.07,.3)
    cylinder(g,0x2f8f55,.12,2.12,.2,.03,.36,.62)
    rock(g,0x5fae4b,-.38,1.56,-.3,.24,.2,.24,1)
  }
  if(!below&&(own>1||own===1&&river)){
    const [a,b]=half(net,id,net.neighbors(id)[0],.02),[u,v]=half(net,id,net.neighbors(id)[0],0)
    const angle=Math.atan2(b-v,a-u)
    // The deck can sit a little above or below its grid height next to a junction.
    const shift=half(net,id,net.neighbors(id)[0],0)[2]-base,tall=base+shift-.1
    box(g,stone,u-x,shift-.31,v-z,.5,.16,1.5,-angle)
    if(tall>.1)box(g,stone,u-x,tall/2-base-.225,v-z,.38,tall,.62,-angle)
  }
  if(net.neighbors(id).length===1){
    const [a,b]=location(net.neighbors(id)[0])
    const angle=Math.atan2(b-z,a-x)
    box(g,0xd35c36,-.16*Math.cos(angle),.19,-.16*Math.sin(angle),.13,.38,1.18,-angle)
  }
  return bake(g)
}

function platform(){
  const g=new T.Group()
  box(g,0x926a49,0,.105,0,1.82,.23,.6)
  box(g,0xffd898,0,.24,0,1.84,.07,.64)
  for(const s of [-1,1])box(g,0x724f38,.59*s,.66,0,.09,.9,.1)
  box(g,0xffefc4,0,.83,0,1.17,.43,.11)
  box(g,0xf55737,0,1.14,0,1.68,.15,.75)
  for(let j=-2;j<=2;j++)box(g,0xfff4db,.33*j,1.22,0,.14,.045,.75)
  return bake(g)
}

// Small pictures for the train picker, drawn once in a temporary renderer.
export function portraits(stock){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setSize(128,96,false)
  const scene=new T.Scene()
  const sun=new T.DirectionalLight(0xfff1d4,2.34)
  sun.position.set(-4,9,8)
  scene.add(new T.HemisphereLight(0xe2efff,0xffecf0,1.82),sun)
  const camera=new T.OrthographicCamera(-1.72,1.72,1.29,-1.29,.1,30)
  camera.position.set(0,7,10)
  camera.lookAt(0,1.02,0)
  const pictures=stock.map(([name,,rear])=>{
    const engine=model(scene,'train-'+name,0,0,0,1,rear?1.05-Math.PI:1.05)
    renderer.render(scene,camera)
    scene.remove(engine)
    return renderer.domElement.toDataURL()
  })
  renderer.dispose()
  renderer.forceContextLoss()
  return pictures
}

// A lineside signal with lamps on both faces, shown in the ride views.
function lamppost(green){
  const g=new T.Group()
  cylinder(g,0x8c8778,0,.06,0,.13,.17,.12)
  cylinder(g,0x4a5661,0,.56,0,.036,.045,1)
  box(g,0x263541,0,1.28,0,.2,.62,.32)
  box(g,0xf6f1e2,0,1.28,0,.12,.7,.4)
  for(const side of [-1,1])for(const [y,lit,on,off] of [[1.42,!green,0xff4a4a,0x57302f],[1.14,green,0x4dff7c,0x2c4a38]]){
    const lamp=cylinder(g,lit?on:off,side*.105,y,0,.095,.095,.04,14)
    lamp.rotation.z=Math.PI/2
    if(lit)lamp.userData.glow=on
    box(g,0x263541,side*.14,y+.115,0,.1,.025,.22)
  }
  const lamps=g.children.filter(m=>m.userData.glow)
  g.remove(...lamps)
  bake(g)
  for(const lamp of lamps){
    lamp.material=new T.MeshBasicMaterial({color:lamp.userData.glow})
    lamp.castShadow=lamp.receiveShadow=false
    g.add(lamp)
  }
  return g
}
// A yellow plate between the rails that points to the chosen exit.
function pointer(){
  const g=new T.Group()
  cylinder(g,0x263541,0,.17,0,.27,.27,.03,20)
  cylinder(g,0xffce47,0,.18,0,.235,.235,.03,20)
  box(g,0x263541,-.03,.2,0,.24,.012,.06)
  for(const s of [-1,1])box(g,0x263541,.075,.2,s*.048,.17,.012,.055,s*.75)
  return bake(g)
}

// The Pine Valley station at the size where its tracks match the dots.
const shrink=spacing/(platformZ[1]-platformZ[0])
export const toWorld=site=>(x,y,z)=>{
  const [u,v]=location(cell(site.x,site.z))
  return [u+x*shrink,y*shrink,v+(z-platformZ[0])*shrink]
}

export class Yard {
  constructor(world,overlay){
    this.world=world
    this.ctx=overlay.getContext('2d')
    this.scene=new T.Scene()
    this.meadow=new T.Color(0x98d46b)
    this.sky=new T.Color(0xbfe6f5)
    this.haze=new T.Fog(this.sky,24,68)
    // Carries the field to the horizon in ride views.
    this.horizon=mesh(this.scene,new T.PlaneGeometry(500,500).rotateX(-Math.PI/2),0x98d46b,0,-.3,0)
    this.horizon.castShadow=false
    for(const light of world.scene.children.filter(i=>i.isLight))this.scene.add(light.clone())
    this.sun=this.scene.children.find(i=>i.isDirectionalLight)
    world.trifles.push(...scenery(this.scene))
    world.simplify()
    this.rails=new T.Group()
    this.stock=new T.Group()
    this.stock.userData.moving=true
    this.scene.add(this.rails,this.stock)
    this.lineside=new T.Group()
    this.scene.add(this.lineside)
    this.posts=[lamppost(false),lamppost(true)]
    this.pointer=pointer()
    this.cache=new Map()
    this.platform=platform()
    this.depots=[]
  }
  // The station buildings, made once for each number of platforms.
  depot(count){
    if(!this.depots[count]){
      const root=new T.Group(),house=new T.Group()
      root.scale.setScalar(shrink)
      stationHouse(house,count)
      bake(house)
      root.add(house)
      this.scene.add(root)
      this.depots[count]={root,dressing:new Dressing(root,count),crowd:new Crowd(root)}
    }
    return this.depots[count]
  }
  signs(net,box){
    this.lineside.clear()
    const homes=net.station?.gates.map((id,side)=>[id,!!box?.green(side)])??[]
    for(const [id,green] of [...net.signals,...homes]){
      const post=this.posts[Number(green)].clone(),{x,z,facing}=roadside(net,id)
      post.position.set(x,location(id)[2]+(net.tunnels.has(id)?1.3:0),z)
      post.rotation.y=-facing
      this.lineside.add(post)
    }
    for(const [id,next] of net.points){
      const plate=this.pointer.clone(),[x,z,y]=location(id),[a,b]=location(next)
      plate.position.set(x,y,z)
      plate.rotation.y=-Math.atan2(b-z,a-x)
      this.lineside.add(plate)
    }
  }
  // Join the whole railway into one piece while trains run, which is much quicker to draw.
  join(){
    if(!this.joined&&this.rails.children.length)this.joined=bake(this.rails)
  }
  rebuild(net){
    this.joined?.geometry.dispose()
    this.joined=null
    this.rails.clear()
    const site=net.station
    this.depots.forEach(d=>{d.root.visible=false})
    if(site){
      const {root}=this.depot(site.count)
      root.visible=true
      root.position.set(...toWorld(site)(0,0,0))
      const key=['points',site.x,site.z,site.count,...site.gates.map(gate=>net.outside(gate).join('+'))].join()
      if(!this.cache.has(key))this.cache.set(key,sweeps(net))
      this.rails.add(this.cache.get(key).clone())
    }
    this.roofs=[...[...net.links.keys()].filter(id=>level(id)>1),...net.tunnels].map(id=>{
      const [x,z,y]=location(id)
      return [x,z,y||1.7]
    })
    for(const [id,list] of net.links){
      const [x,z,y]=location(id)
      const river=onRiver(x,z)
      const below=level(id)>0&&net.links.has(id%floor),above=net.links.has(id%floor+top*floor)
      const covered=net.tunnels.has(id)
      const key=[river,level(id),below,covered&&[above,id%floor%2],
        list.map(n=>n-id+(covered&&net.tunnels.has(n)?'t':'')),this.nearby(net,id,river)].join()
      if(!this.cache.has(key))this.cache.set(key,tile(net,id,river,below,above))
      const track=this.cache.get(key).clone()
      track.position.set(x,y,z)
      this.rails.add(track)
      if(net.stops.has(id)){
        const station=this.platform.clone()
        const [a,b]=location(list[0])
        const angle=Math.atan2(b-z,a-x)
        station.position.set(x+Math.sin(angle)*(y?1.18:.96),y,z-Math.cos(angle)*(y?1.18:.96))
        station.rotation.y=-angle
        this.rails.add(station)
        if(y)box(this.rails,stone,station.position.x,y/2,station.position.z,.4,y,.4,-angle)
      }
    }
    this.stock.clear()
    for(const {kind,cars} of net.engines.values()){
      const train=new T.Group()
      for(const [name,,rear] of [roster[kind],...cars.map(c=>carriages[c])]){
        model(train,'train-'+name,0,.17,0,.586).userData.turn=rear?Math.PI:0
      }
      this.stock.add(train)
    }
  }
  // Walls and fences depend on the tracks around them, so those are part of a tile's key.
  nearby(net,id,river){
    if(!river&&!level(id)&&!net.neighbors(id).some(level))return ''
    const around=[]
    for(const dx of [-2,-1,0,1,2])for(const dz of [-2,-1,0,1,2]){
      const x=id%width+dx,z=Math.floor(id%floor/width)+dz
      for(let y=0;y<=top;y++){
        const at=cell(x,z,y),list=at===null?[]:net.neighbors(at)
        if(list.length)around.push(dx+':'+dz+':'+y+':'+list.map(n=>n-at).sort())
      }
    }
    return around.join(';')
  }
  screen(x,z,y=0){
    const w=this.world
    return [w.w/2+(w.portrait?z-w.cz:x-w.cx)*w.scale,
      w.middle+((w.portrait?w.cx-x:z-w.cz)*w.pitch-y*w.rise)*w.scale]
  }
  // The train drawn nearest a point on screen while the trains are running.
  hit(net,sim,px,py){
    const {ride,w,high:h,scale}=this.world
    let best=null,near=1
    sim.trains.forEach((train,i)=>{
      for(const {x,z,y} of vehicles(net,train)){
        const [u,v]=this.screen(x,z,y)
        const p=ride?ride.project(x,y+.6,z,w,h):{x:u,y:v-scale*.35}
        if(!p)continue
        const reach=Math.max(26,ride?h*.9/p.away:scale)
        const d=Math.hypot(p.x-px,p.y-py)/reach
        if(d<near){best=i;near=d}
      }
    })
    return best
  }
  // With a network, raised track under the pointer wins over the ground behind it.
  pick(px,py,net){
    const w=this.world
    let best=null,near=.55*spacing*w.scale
    if(net)for(const id of net.links.keys())if(level(id)){
      const [u,v]=this.screen(...location(id))
      const d=Math.hypot(u-px,v-py)
      if(d<near){best=id;near=d}
    }
    if(best!==null)return best
    const dx=(px-w.w/2)/w.scale,dz=(py-w.middle)/w.scale/w.pitch
    const x=w.cx+(w.portrait?-dz:dx),z=w.cz+(w.portrait?dx:dz)
    return cell(Math.round(x/spacing)+10,Math.round(z/spacing)+7)
  }
  draw(net,sim,dt=0){
    const {renderer,shadows,camera,ride,w,h,high,inset}=this.world,box=sim?.box
    const trains=sim?sim.trains:Array.from(net.engines,([at,engine])=>muster(net,at,engine))
    trains.forEach((train,i)=>{
      const places=vehicles(net,train)
      this.stock.children[i].children.forEach((object,j)=>{
        const place=places[j]
        object.visible=!!place
        if(!place)return
        const {turn}=object.userData
        object.position.set(place.x,place.y+.17,place.z)
        object.rotation.set(turn?place.slope:-place.slope,place.angle+turn,0,'YXZ')
      })
    })
    if(net.station){
      const {dressing,crowd}=this.depot(net.station.count)
      dressing.draw(box??{opens:480,elapsed:0},0,(_,p)=>yardSign(box,p))
      crowd.draw(box?.people??[],box?.elapsed??0)
    }
    if(ride?.view==='stand')ride.aim(w,high)
    else if(ride){
      const train=sim.trains[ride.train]
      ride.update(vehicles(net,train),train.backward,dt,w,high,this.roofs)
    }
    this.scene.background=ride?this.sky:this.meadow
    this.scene.fog=ride?this.haze:null
    this.horizon.visible=!!ride
    this.lineside.visible=!!ride
    // At track level, only the part of the screen above the desk is drawn.
    renderer.setViewport(0,ride?inset:0,w,ride?high:h)
    shadows.render(this.scene,this.sun,ride?ride.camera:camera)
  }
  // Where the station would stand if it were placed here. Red means there is no room.
  outline(net,hover){
    const {ctx}=this,count=net.station?.count??this.count,site=layout(...fit(...coords(hover),count),count)
    const trial=Network.read(net.serialize())
    let room=true
    try{trial.settleStation(site.x,site.z,count)}catch{room=false}
    const color=room?'#ffcf41':'#fe544b',at=toWorld(site)
    ctx.beginPath()
    const front=[-2.3,2.3,4.3,8.8][count-1]
    for(const [x,z] of [[-6.2,-9.4],[6.2,-9.4],[6.2,front],[-6.2,front]]){
      const [a,,c]=at(x,0,z)
      ctx.lineTo(...this.screen(a,c))
    }
    ctx.closePath()
    ctx.fillStyle=color+'44';ctx.fill()
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.lineJoin='round';ctx.stroke()
    ctx.beginPath()
    for(const [a,b] of site.edges){ctx.moveTo(...this.screen(...location(a)));ctx.lineTo(...this.screen(...location(b)))}
    ctx.lineWidth=5;ctx.stroke()
  }
  guide(net,tool,anchor,hover,chosen,kind){
    const {ctx,world:w}=this
    const scale=Math.min(devicePixelRatio,2)
    if(ctx.canvas.width!==Math.round(w.w*scale)||ctx.canvas.height!==Math.round(w.h*scale)){
      ctx.canvas.width=Math.round(w.w*scale)
      ctx.canvas.height=Math.round(w.h*scale)
    }
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,w.w,w.h)
    if(!tool)return
    const dot=(id,r,fill,stroke,line=1)=>{
      const [a,b]=this.screen(...location(id))
      ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2)
      ctx.fillStyle=fill;ctx.fill()
      ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke()
    }
    const track=tool==='track'||tool==='switch'||tool==='bridge'
    const radius=Math.max(2.2,Math.min(4,w.scale*.12))
    if(tool!=='pan'){
      for(let id=0;id<width*height;id++){
        if(net.covers(id)&&!net.links.has(id)||net.swept(id))continue
        if(net.links.has(id))dot(id,radius+1,'#fffbe6cc','#2c3b47aa',1.5)
        else if(track)dot(id,radius,'#fffce6b0','#537d434d')
      }
      if(tool!=='track')for(const id of net.links.keys())if(level(id))dot(id,radius+1,'#fffbe6cc','#2c3b47aa',1.5)
    }
    // Rings where the railway joins the station.
    if(track&&net.station)for(const id of net.station.gates)if(!net.outside(id).length)dot(id,10,'#ffcf41','#273648',3)
    if(tool==='station'&&hover!==null)this.outline(net,hover)
    if(net.engines.has(chosen)){
      const list=vehicles(net,muster(net,chosen,net.engines.get(chosen)))
      ctx.beginPath()
      // The repeated first point draws a dot for an engine on its own.
      for(const {x,z,y} of [list[0],...list])ctx.lineTo(...this.screen(x,z,y))
      ctx.lineCap='round';ctx.lineJoin='round'
      ctx.strokeStyle='#ffe05a';ctx.lineWidth=w.scale*1.8+5;ctx.stroke()
      // Clear the middle so only an outline remains around the train.
      ctx.globalCompositeOperation='destination-out'
      ctx.lineWidth=w.scale*1.8;ctx.stroke()
      ctx.globalCompositeOperation='source-over'
    }
    if(anchor!==null){
      if(hover!==null){
        ctx.beginPath()
        let path=[anchor,hover],possible=true
        try{path=plan(kind,anchor,hover)}catch{possible=false}
        for(const id of path)ctx.lineTo(...this.screen(...location(id)))
        ctx.lineCap='round';ctx.lineJoin='round'
        ctx.strokeStyle='#1e3847aa';ctx.lineWidth=14;ctx.stroke()
        ctx.strokeStyle=possible?'#ffcf41':'#fe544b';ctx.lineWidth=8;ctx.stroke()
      }
      dot(anchor,9,'#ffcf41','#273648',3)
    }
    if(hover!==null&&tool!=='pan'&&tool!=='station'){
      dot(hover,10,tool==='erase'?'#fe544b':'#fffbe4d1','#273648',2.5)
    }
  }
}
