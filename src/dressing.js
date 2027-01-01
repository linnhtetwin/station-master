import * as T from 'three'
import {box,cylinder,rock,bake} from './objects.js'
import {roofs} from './weather.js'
import {floorY,platformEnd,islands} from './station.js'
import {sign} from './signs.js'

const green=0x2c7a68,cream=0xffefc9,red=0xf14732,iron=0x394455,navy='#2b5f8f'
const ink='#22313d',paper='#fff9e6'
const pi=Math.PI

// A flat board with lettering, readable from both sides when asked.
function board(w,h,paint,both=false){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=Math.round(512*h/w)
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  const group=new T.Group()
  face.position.z=.035
  group.add(face)
  if(both){
    const back=face.clone()
    back.position.z=-.035
    back.rotation.y=pi
    group.add(back)
  }
  let shown
  group.show=(...args)=>{
    const key=args.join('|')
    if(key===shown)return
    shown=key
    ctx.textBaseline='middle'
    paint(ctx,canvas.width,canvas.height,...args)
    map.needsUpdate=true
  }
  return group
}
function write(ctx,text,x,y,size,width,align='left'){
  ctx.textAlign=align
  do ctx.font='600 '+size+'px Fredoka,sans-serif'
  while(ctx.measureText(text).width>width&&(size-=2)>10)
  ctx.fillText(text,x,y)
}
function nameplate(ctx,w,h){
  ctx.fillStyle=paper
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle=navy
  ctx.fillRect(9,9,w-18,h-18)
  ctx.fillStyle=paper
  write(ctx,'Pine Valley',w/2,h*.53,h*.68,w-60,'center')
}
// Platform number, then the train that is there or expected next.
function departures(ctx,w,h,platform,color,place,detail){
  ctx.fillStyle=ink
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle=color||navy
  ctx.fillRect(0,0,h*.86,h)
  ctx.fillStyle=paper
  write(ctx,String(platform+1),h*.43,h*.54,h*.84,h,'center')
  write(ctx,place,h,h*.32,h*.46,w-h-16)
  ctx.fillStyle='#ffd469'
  write(ctx,detail,h,h*.76,h*.34,w-h-16)
}
// A dial facing along +z, with hands that follow the station's time.
function dial(radius){
  const g=new T.Group(),fixed=new T.Group()
  cylinder(fixed,iron,0,0,0,radius*1.18,radius*1.18,.06,28).rotation.x=pi/2
  cylinder(fixed,0xfff8d9,0,0,.02,radius,radius,.05,28).rotation.x=pi/2
  for(let i=0;i<12;i++){
    const a=i*pi/6,long=i%3?.1:.2
    box(fixed,iron,Math.sin(a)*radius*.84,Math.cos(a)*radius*.84,.048,radius*.07,radius*long,.01).rotation.z=-a
  }
  bake(fixed)
  const hand=(length,width,color,z)=>{
    const h=new T.Group()
    // Too small for a visible shadow, and always moving.
    box(h,color,0,length*.42,z,width,length,.012).castShadow=false
    g.add(h)
    return h
  }
  g.add(fixed)
  const hour=hand(radius*.56,radius*.13,iron,.056),minute=hand(radius*.82,radius*.08,0xc8402f,.07)
  // The face lights up with the lamps.
  const face=new T.Mesh(new T.CircleGeometry(radius,28),new T.MeshBasicMaterial({color:0xffe9b5,transparent:true,opacity:0,depthWrite:false}))
  face.position.z=.049
  g.add(face)
  g.set=(m,lit)=>{
    face.material.opacity=lit*.85
    hour.rotation.z=-m/720*2*pi
    minute.rotation.z=-m/60*2*pi
  }
  return g
}
export class Dressing {
  constructor(scene,count=4){
    const further=islands.slice(0,Math.floor(count/2))
    const fixed=new T.Group(),moving=new T.Group(),glass=new T.Group()
    scene.add(fixed,moving)
    // Glass canopies along platform 1, and a shelter at the quiet end of the island
    // where it cannot hide a train from above.
    for(const roof of roofs.slice(0,2))this.canopy(fixed,glass,...roof)
    for(const z of further)this.shelter(fixed,glass,z)
    this.clocks=[]
    const clock=(radius,x,y,z,turn=0)=>{
      const d=dial(radius)
      d.position.set(x,y,z)
      d.rotation.y=turn
      moving.add(d)
      this.clocks.push(d)
    }
    const name=(w,h,x,y,z,both)=>{
      const b=board(w,h,nameplate,both)
      b.position.set(x,y,z)
      b.show()
      moving.add(b)
      box(fixed,iron,x,y,both?z:z-.02,w+.08,h+.08,.05)
    }
    // The booking hall: station name over the door, and the big clock.
    name(2.1,.44,0,2.3,-6.66)
    clock(.4,0,3.42,-6.68)
    // A clock on the canopy post, for platform 1.
    for(const s of [-1,1])clock(.21,-1.65+s*.08,1.3,-5.05,s*pi/2)
    // Island name board and the post with the two departure signs and a clock.
    for(const z of further){
      for(const s of [-1,1])box(fixed,green,1.35+s*.8,floorY+.42,z,.08,.86,.08)
      name(1.7,.36,1.35,floorY+.92,z,true)
      cylinder(fixed,green,-1.85,1.15,z,.05,.07,1.7)
      box(fixed,green,-1.85,1.98,z,.07,.07,2.3)
      for(const s of [-1,1])clock(.21,-1.85+s*.09,1.27,z,s*pi/2)
    }
    this.signs=[[-1.75,1.6,-5.72,1.2],[-1.85,1.72,.38,1.06],[-1.85,1.72,1.62,1.06],[-1.85,1.72,islands[1]-.62,1.06]].slice(0,count).map(([x,y,z,w])=>{
      const h=.36,b=board(w,h,departures,true)
      b.position.set(x,y,z)
      b.rotation.y=-pi/2
      moving.add(b)
      box(fixed,iron,x,y,z,.05,h+.07,w+.07)
      for(const s of [-1,1])box(fixed,green,x,y+.24,z+s*w*.36,.035,.16,.035)
      return b
    })
    // Flower tubs at the platform ends.
    for(const [x,z] of [[-5.85,-4.95],...further.map(z=>[2.9,z]),[5.75,-4.95]]){
      box(fixed,0x8d5543,x,floorY+.13,z,.6,.26,.34)
      for(let i=0;i<5;i++){
        const a=x+(i-2)*.115
        rock(fixed,0x4c9a3c,a,floorY+.31,z+(i%2-.5)*.1,.11,.1,.11,i)
        rock(fixed,[0xff6d84,0xffd24a,0xfff6e4][i%3],a,floorY+.42,z+(i%2-.5)*.12,.06,.06,.06,i)
      }
    }
    bake(fixed)
    bake(glass)
    const panes=glass.children[0]
    panes.material=new T.MeshLambertMaterial({color:0xc9f0f2,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false})
    panes.castShadow=panes.receiveShadow=false
    scene.add(glass)
  }
  canopy(fixed,glass,from,to,back,front){
    const mid=(from+to)/2,w=to-from,depth=front-back,high=2.3,low=2.08
    const slope=Math.atan2(high-low,depth),at=f=>high-(high-low)*f
    box(glass,0xffffff,mid,at(.5)+.03,(back+front)/2,w,.03,depth).rotation.x=slope
    const ribs=Math.round(w/.7)
    for(let i=0;i<=ribs;i++)box(fixed,green,from+w*i/ribs,at(.5),(back+front)/2,.05,.06,depth).rotation.x=slope
    for(const f of [0,.5,1])box(fixed,green,mid,at(f),back+depth*f,w+.05,.08,.07)
    // Striped boards along the front edge.
    const n=Math.round(w/.21)
    for(let i=0;i<n;i++)box(fixed,i%2?0xfff5dc:red,from+w*(i+.5)/n,low-.12,front+.04,w/n,i%2?.2:.26,.035)
    for(const x of [from+.15,to-.15]){
      cylinder(fixed,green,x,(low+floorY)/2,front-.1,.045,.065,low-floorY)
      cylinder(fixed,cream,x,floorY+.1,front-.1,.08,.1,.2)
      box(fixed,green,x,low-.2,front-.3,.05,.05,.5).rotation.x=.75
    }
  }
  shelter(fixed,glass,z){
    const from=-platformEnd+.15,to=-4.05,mid=(from+to)/2,w=to-from
    for(const s of [-1,1]){
      box(glass,0xffffff,mid,2.16,z+s*.5,w,.03,1).rotation.x=-s*.16
      box(fixed,green,mid,2.24,z+s*.99,w+.05,.07,.06)
      for(let i=0;i<=3;i++)box(fixed,green,from+w*i/3,2.13,z+s*.5,.045,.05,1).rotation.x=-s*.16
      const n=10
      for(let i=0;i<n;i++)box(fixed,i%2?0xfff5dc:red,from+w*(i+.5)/n,2.12,z+s*1.02,w/n,i%2?.16:.21,.03)
    }
    box(fixed,green,mid,2.06,z,w+.05,.09,.09)
    // Both posts stand behind the spot where the stationmaster looks out.
    for(const x of [from+.05,from+.5]){
      cylinder(fixed,green,x,(2.06+floorY)/2,z,.05,.07,2.06-floorY)
      for(const s of [-1,1])box(fixed,green,x,1.95,z+s*.27,.05,.05,.62).rotation.x=-s*.6
    }
  }
  draw(game,lit,describe=sign){
    for(const c of this.clocks)c.set(game.opens+game.elapsed/2,lit)
    this.signs.forEach((s,p)=>s.show(p,...describe(game,p)))
  }
}
