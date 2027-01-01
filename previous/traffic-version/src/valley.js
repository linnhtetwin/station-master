import * as T from 'three'
import {model,mesh,box,cylinder,rock,bake} from './objects.js'
import {incoming,outgoing,shortcut,stationZ,siding} from './railway.js'

let seed=734
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const pick=a=>a[Math.floor(rand()*a.length)]
const river=z=>-1.8+1.18*Math.sin(z*.43)+.05*z
const bank=z=>1.52+.15*Math.cos(z*1.1)
const grass=0x98d46b,wood=0x885137,iron=0x394455
const pi=Math.PI
const shades=[]

function contactShadows(scene) {
  const size=64
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')
  const g=ctx.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'rgba(32,56,49,.5)')
  g.addColorStop(.56,'rgba(32,56,49,.19)')
  g.addColorStop(1,'rgba(32,56,49,0)')
  ctx.fillStyle=g
  ctx.fillRect(0,0,size,size)
  const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false})
  const batch=new T.InstancedMesh(new T.PlaneGeometry(1,1),shadow,shades.length)
  const matrix=new T.Object3D()
  matrix.rotation.x=-pi/2
  shades.forEach(([x,z,w,d],i)=>{
    matrix.position.set(x,.017,z)
    matrix.scale.set(w,d,1)
    matrix.updateMatrix()
    batch.setMatrixAt(i,matrix.matrix)
  })
  scene.add(batch)
}

// A continuous strip follows a series of sample points, with offsets measured
// perpendicular to the centerline. Used for ballast, rails and riverbanks.
export function strip(root,color,pts,left,right,y) {
  const vertices=[],faces=[]
  pts.forEach(([x,z,angle,lift=0],i)=>{
    for(const w of [left,right])vertices.push(x-w*Math.sin(angle),y+lift,z+w*Math.cos(angle))
    const n=i*2
    if(n)faces.push(n-2,n-1,n,n-1,n+1,n)
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return mesh(root,geo,color,0,0,0)
}
function track(root,start,end,fn,y=0) {
  const pts=[]
  let dist=.45
  for(let i=0;i<=Math.ceil((end-start)*14);i++){
    const x=Math.min(end,start+i/14),z=fn(x)
    const angle=Math.atan2(fn(x+.02)-fn(x-.02),.04)
    if(i) dist+=Math.hypot(x-pts[i-1][0],z-pts[i-1][1])
    if(dist>.42){
      box(root,pick([0x955436,0x995e40,0x874933]),x,.092+y,z,.215,.09,1.46,-angle)
      for(const s of [-.55,.55])box(root,iron,x-s*Math.sin(angle),.143+y,z+s*Math.cos(angle),.071,.018,.066,-angle)
      dist-=.43
    }
    pts.push([x,z,angle])
  }
  strip(root,0x918574,pts,-.82,.82,.029+y)
  strip(root,0xb5ab96,pts,-.76,.76,.037+y)
  for(const side of [-.405,.405]){
    strip(root,0x373745,pts,side-.084,side+.084,.15+y)
    strip(root,0x6c7480,pts,side-.052,side+.052,.167+y)
    strip(root,0xd6d5cb,pts,side-.048,side-.01,.172+y)
  }
}
function bridge(root,fn) {
  for(let x=-4.25;x<.8;x+=.22) {
    const z=fn(x),angle=-Math.atan2(fn(x+.1)-fn(x-.1),.2)
    box(root,wood,x,-.09,z,.32,.206,2.04,angle)
    for(const s of [-1,1]){
      box(root,iron,x,-.16,z+s*1.01,.26,.28,.11,angle)
      box(root,0xc84f34,x,.44,z+s*1.01,.25,.085,.09,angle)
    }
  }
  for(let i=0;i<=8;i++){
    const x=-4.25+i*.63
    for(const s of [-1,1]){
      box(root,0xda5936,x,.22,fn(x)+s,.112,.55,.11)
      if(i%4===0)box(root,0x776b65,x,-.43,fn(x)+s*.8,.4,.68,.38)
    }
  }
}
export function water(root){
  const bands=[[-44,-.2,grass,0],[.2,44,grass,0],[-.42,.42,0xf5cd83,-.19],[-.13,.13,0x87e8d7,-.15],[.02,-.02,0x41cdd3,-.13],[.19,-.19,0x23b8d2,-.11]]
  for (const [a,b,c,y] of bands) {
    const pts=[]
    for(let z=36;z>=-36;z-=.4) {
      const x=river(z)
      const lo=a===-44?-44:x+(b===44?1:-1)*bank(z)+a
      const hi=b===44?44:x+(a===-44?-1:1)*bank(z)+b
      pts.push([lo,y,z],[hi,y,z])
    }
    const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3))
    const idx=[]
    for(let i=2;i<pts.length;i+=2)idx.push(i-2,i-1,i,i,i-1,i+1)
    geo.setIndex(idx);geo.computeVertexNormals()
    mesh(root,geo,c,0,0,0)
  }
  for(let z=-30;z<30;z+=.26){
    const s=rand()<.5?1:-1,x=river(z)
    box(root,pick([0x67dcde,0x9aeee5,0x36bfc9]),x+(rand()-.5)*2.65,-.089,z,.08+.48*rand(),.012,.022+rand()*.044)
    if(rand()<.38){
      const size=.1+rand()*.28
      rock(root,pick([0x938f7d,0xb5aea1,0x91857a]),x+s*(bank(z)+.14),-.052,z,size,size*.78,size*.9,rand()*3)
    }
  }
}
function tree(root,x,z,k) {
  // Keep the nearest train visible over foreground treetops.
  const tracks=x<-4?[incoming(0,x),incoming(1,x)]:stationZ.map((_,i)=>outgoing(i,x))
  if(x>siding && x<9)tracks.push(shortcut(0,x),shortcut(1,x))
  for(const line of tracks)if(z>line)k=Math.min(k,Math.max(.42,(z-line-.7)/2.6))
  shades.push([x,z,2.4*k,2.25*k])
  const pine=rand()<.64
  cylinder(root,wood,x,.46*k,z,.088*k,.14*k,k)
  if(pine) {
    const c=pick([0x207650,0x238956,0x218369,0x37994b,0x309254,0x3b9c68])
    for(let i=0;i<3;i++)cylinder(root,new T.Color(c).multiplyScalar(1+i*.126),x,(1+i*.47)*k,z,.036*k,(.73-.115*i)*k,1.18*k,8)
  } else {
    const c=pick([0x75b737,0x61b64b,0xb2c63f,0x499c43,0x80c53c,0x4fb259])
    rock(root,c,x,1.28*k,z,.76*k,.92*k,.72*k,x)
    rock(root,c,x-.34*k,1.09*k,z+.22*k,.56*k,.62*k,.56*k,z)
  }
}
function fence(root,x,z,count,spacing=.77,rot=0){
  for(let i=0;i<count;i++){
    const a=x+i*spacing*Math.cos(rot),b=z-i*spacing*Math.sin(rot)
    box(root,0xb06f42,a,.265,b,.107,.53,.11,rot)
    if(i<count-1)for(const h of [.19,.4])box(root,0xe3ae70,a+spacing*.5*Math.cos(rot),h,b-spacing*.5*Math.sin(rot),spacing,.068,.064,rot)
  }
}
function station(root,x,z,color){
  const y=z-1.93
  shades.push([x,y,8.4,3.7])
  box(root,0x8e8179,x+.21,.11,y,5.74,.22,2.05)
  box(root,0xead3af,x+.21,.24,y,5.78,.09,2.09)
  for(let i=-12;i<=14;i++)box(root,0xffc04c,x+i*.208,.3,z-1.05,.16,.03,.13)
  box(root,0xffe1ac,x,1.1,y-.12,2.91,1.68,1.41)
  box(root,0xa06442,x,.45,y-.12,2.97,.35,1.43)
  for(let i of [-1,1]) {
    box(root,0x613c31,x+i*.94,1.04,y+.6,.63,.72,.07)
    box(root,0x95d6ec,x+i*.94,1.04,y+.64,.5,.54,.045)
    box(root,0xffefd7,x+i*.94,1.04,y+.68,.045,.6,.04)
    box(root,0xffffff,x+i*.94,1.04,y+.68,.55,.04,.04)
    box(root,0x8d4935,x+i*1.4,1,y+.6,.11,1.42,.12)
    box(root,color,x,2.06,y-.11+i*.43,3.5,.16,1.04).rotation.x=i*.49
    box(root,0x774236,x,1.79,y-.11+i*.9,3.55,.11,.13)
    for(let j=-6;j<=6;j++)box(root,new T.Color(color).multiplyScalar(.8),x+j*.27,2.14,y-.11+i*.45,.035,.046,1.01).rotation.x=i*.49
  }
  box(root,color,x,2.34,y-.11,3.58,.13,.16)
  box(root,0xffefc9,x,1.87,y+.79,.91,.99,.32)
  for(const i of [-1,1]) box(root,iron,x+i*.26,2.33,y+.77,.72,.098,.55).rotation.z=-i*.55
  cylinder(root,iron,x,1.96,y+.97,.3,.3,.09,20).rotation.x=pi/2
  cylinder(root,0xfff8d9,x,1.96,y+1.021,.252,.252,.04,20).rotation.x=pi/2
  box(root,iron,x,2.045,y+1.05,.043,.18,.02)
  box(root,iron,x+.063,1.93,y+1.052,.16,.045,.02).rotation.z=-.4
  box(root,0x653f36,x,.85,y+.61,.72,1.16,.09)
  box(root,0x82bed3,x,1.04,y+.67,.55,.51,.04)
  box(root,color,x,.51,y+.68,.53,.29,.05)
  box(root,0x8d5543,x+1,2.12,y-.28,.36,.95,.36)
  box(root,0x784639,x+1,2.56,y-.28,.45,.18,.45)
  for(const dx of [-2.41,-1.81]){
    cylinder(root,iron,x+dx,.99,y,.054,.07,1.4)
    box(root,color,x+dx,1.56,y,.19,.22,.2)
  }
  box(root,color,x-2.14,1.73,y,1.06,.17,1.46)
  for(let j=0;j<3;j++)box(root,0xfff5dc,x-2.5+j*.36,1.83,y,.16,.05,1.46)
  box(root,wood,x-2.24,.58,y,.96,.16,.36)
  for(const dx of [1.88,2.4])box(root,0xc68d4e,x+dx,.57,y+.25,.5,.55,.46,.08)
  box(root,0xe7ac66,x+2.19,1.07,y+.21,.49,.48,.49,-.19)
}

function village(root) {
  const road=0x81868a,curb=0xd3cbb3
  box(root,curb,-18,.018,.68,17,.035,2.57)
  box(root,road,-18,.041,.68,17,.03,1.94)
  cylinder(root,curb,-9.61,.016,.68,1.27,1.27,.034,24)
  cylinder(root,road,-9.61,.04,.68,.97,.97,.038,24)
  for(const x of [-9.72,-9.5,-9.28,-9.06])box(root,0xfff9e4,x,.072,.68,.115,.02,1.31)
  for(let i=-26;i<-10;i++)box(root,0xf7efca,i,.063,.68,.52,.017,.065)
  for(const [i,n] of [...'kgmbor'].entries()){
    const x=-11.24-i*3.04
    box(root,0xb9d670,x,.02,-1.9,2.95,.042,2.84)
    box(root,curb,x,.05,-.72,.68,.05,1.05)
    model(root,'building-type-'+n,x,.04,-2,1.48,0,[0xe65f3c,0x479aa6,0xffae44][i%3])
    fence(root,x-1.43,-.62,4,.72,pi/2)
    tree(root,x-1.03,-.67,.72)
    if(i>0){
      model(root,'building-type-'+pick([...'rkgao']),x,.01,3.65,1.43,pi,pick([0xe86e48,0x488fad,0xffb54b]))
      tree(root,x-1.26,2.79,.7)
    }
  }
  model(root,'taxi',-12,.07,.23,.36,pi/2)
  model(root,'suv',-17,.07,1.12,.4,-pi/2)
  model(root,'sedan',-21,.07,.23,.4,pi/2)
  for(const x of [-10.17,-14.57,-18.97]){
    cylinder(root,iron,x,.74,1.9,.04,.07,1.42)
    box(root,0xffedaa,x,1.51,1.9,.21,.29,.21)
    box(root,iron,x,1.69,1.9,.27,.08,.27)
  }
  model(root,'water-tower',-8.15,0,-8.51,1.55)
  model(root,'building-m',-11.3,0,-10.39,1.73)
  model(root,'building-e',-15.04,0,-10.6,1.87)
  model(root,'shipping-container-a',-9.85,0,-8.39,.98)
  model(root,'shipping-container-b',-12.66,0,-8.4,.98)
  fence(root,-16,-7.86,12)
  // Fields, straw bales and a farm lane in the foreground.
  for(let i=0;i<2;i++){
    const x=-11-i*5.3
    box(root,0xbd873b,x,.02,11,5.12,.04,5.14)
    for(let j=0;j<14;j++)box(root,pick(i?[0x91b947,0xb1c444]:[0xefbd37,0xffca43,0xf7b632]),x-2.38+j*.36,.11,11,.31,.18+rand()*.14,5.02)
    fence(root,x-2.5,8.18,8,.709)
  }
  for(const [x,z] of [[-12,9],[-11.9,10],[-15,10.4],[-9.8,11]]) {
    const b=cylinder(root,0xffde71,x,.56,z,.4,.4,.75,12); b.rotation.z=pi/2
    for(const d of [-.22,.22])cylinder(root,0xd18b39,x+d,.56,z,.41,.41,.066,12).rotation.z=pi/2
  }
  model(root,'building-i',-6.65,0,10.32,1.62,0)
  model(root,'truck',-6.1,0,8.33,.42,-1.2)
  fence(root,-8.16,8.45,6,.79,-pi/2)
  for(let i=0;i<3;i++){
    const x=10.6+i*3.1
    model(root,'building-type-'+['m','b','o'][i],x,0,10.69,1.51,pi,[0xc55643,0x569cb2,0xf19a34][i])
    fence(root,x-1.36,9,5,.71)
    tree(root,x-1.3,10,.87)
  }
}
function riverside(root,scene) {
  // A low wooden jetty and a moored rowing boat upstream of the crossing.
  const z=-7.54,x=river(z)
  for(let i=0;i<9;i++)box(root,0xd59352,x-2.23+i*.186,.041,z,.168,.11,.98)
  for(const a of [-1.98,-.84])for(const b of [-.42,.42]){
    cylinder(root,wood,x+a,-.01,z+b,.082,.082,.69)
    cylinder(root,0xebaf6e,x+a,.351,z+b,.082,.082,.04)
  }
  const boat=new T.Group()
  box(boat,0x8f522f,0,0,0,.47,.13,1.21)
  for(const s of [-1,1]){
    box(boat,0xc14331,s*.259,.07,0,.075,.28,1.32)
    box(boat,0xffedc5,s*.26,.217,0,.085,.055,1.32)
    box(boat,0xffdf92,0,.156,s*.31,.49,.07,.19)
    box(boat,0xba5633,0,.079,s*.644,.48,.24,.055)
    box(boat,wood,s*.39,.25,.09,.049,.041,.93,s*.33)
  }
  boat.position.set(x-.32,-.05,z+.14)
  boat.rotation.y=-.24
  scene.add(boat)
  for(const [x,z] of [[-6.56,-7],[-6.03,-6.46],[2.5,-3.84],[3,-4.01],[5.28,4.64],[4.8,4.44],[-5.32,6.39],[-3.71,8.63],[8.41,2.62],[7.66,-2.39]]){
    for(let j=0;j<5;j++){
      const r=.23+.16*Math.sin(j)
      rock(root,j%2?0x5ea13f:0x79b23c,x+.2*j,.15,z+Math.sin(j)*.17,r,r,r)
      box(root,j%2?0xffdf57:0xfff3d6,x+.19*j,.18+r,z+Math.sin(j)*.17,.09,.09,.09)
    }
  }
  return boat
}
function clear(x,z) {
  if(Math.abs(x-river(z))<bank(z)+.68) return false
  if(x<-9 && Math.abs(z)<4.9 || x < -6 && z< -7.5 && z>-13 || x<-4 && x>-19 && z>7.5 && z<14)return false
  if(x>8.3 && x<15.7 && stationZ.some(a=>z>a-3.7 && z<a+.84))return false
  if(x>8.5 && x<19 && z>8.1 && z<12.3)return false
  if(x>-7.3 && x< -5.6 && Math.abs(z)<5 || x>-5.8 && x<-2 && z<-6.7 && z>-8.6)return false
  if(x<-4 && Math.abs(Math.abs(z)-approachZ(x))<1.66)return false
  if(x>-8.8 && x<9.3 && Math.abs(Math.abs(z)-shortcut(1,x))<1.75)return false
  if(x>=-5 && stationZ.some((_,i)=>Math.abs(z-outgoing(i,x))<1.97))return false
  return true
}
const approachZ=x=>incoming(1,x)
export function makeValley(scene) {
  const base=new T.Group()
  water(base)
  track(base,-38,-4,x=>incoming(0,x))
  track(base,-38,-4,x=>incoming(1,x),.002)
  track(base,-4,38,()=>0)
  track(base,.6,38,x=>outgoing(0,x),.003)
  track(base,3.8,38,x=>outgoing(2,x),.005)
  bridge(base,()=>0)
  village(base)
  const boat=riverside(base,scene)
  stationZ.forEach((z,i)=>station(base,12.15,z,[0xf14732,0x258ae1,0xf9a120][i]))
  for(let i=0;i<2400;i++) {
    const x=rand()*62-31,z=rand()*46-23
    if(Math.abs(x-river(z))<2.15)continue
    const size=rand()*.87+.14
    box(base,pick([0x91ce62,0xa1d96d,0x9dd666,0x95d169]),x,.005+rand()*.003,z,size,.005,size*.65)
    if(!clear(x,z))continue
    if(rand()<.34){
      const c=pick([0xffeb8c,0xfff5df,0xffbd47,0xfc7651,0x71b148])
      for(let j=0;j<4;j++)box(base,c,x+rand()*.52,.058,z+rand()*.36,.076,.107,.08)
    }else if(rand()<.37){
      for(let j=0;j<3;j++)box(base,0x75b747,x+j*.1,.077,z,.067,.12+rand()*.12,.067).rotation.z=(1-j)*.48
    }
  }
  for(let x=-30;x<31;x+=1.15)for(let z=-23;z<24;z+=1.15){
    const a=x+rand()*.8,b=z+rand()*.8
    if(!clear(a,b) || rand()>.51+.23*Math.sin(x+z*.59))continue
    if(rand()<.17){
      const r=rand()*.5+.24
      rock(base,pick([0x969d86,0xa6ae99,0xb4b59a]),a,r*.14,b,r,r*.74,r*.86,rand())
    }else tree(base,a,b,.65+rand()*.58)
  }
  bake(base)
  scene.add(base)
  contactShadows(scene)
  const branches=[0,1].map(i=>{
    const group=new T.Group()
    const fn=x=>shortcut(i,x)
    track(group,siding,9,fn,.009)
    bridge(group,fn)
    bake(group)
    scene.add(group)
    return group
  })
  return {branches,boat}
}
