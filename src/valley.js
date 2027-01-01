import * as T from 'three'
import {model,mesh,box,cylinder,rock,bake,landscape} from './objects.js'
import {platformZ,platformEnd,islands,mainZ,throat,lineZ,footbridge,floorY} from './station.js'

let seed=734
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const pick=a=>a[Math.floor(rand()*a.length)]
const river=z=>-1.8+1.18*Math.sin(z*.43)+.05*z
const bank=z=>1.52+.15*Math.cos(z*1.1)
const grass=0x98d46b,wood=0x885137,iron=0x394455
const pi=Math.PI
// The river runs past the western end of the station.
const west=-17.2
const stream=z=>river(z)+west
const shades=[]
// Lanterns and station windows, so they can be lit in the evening.
export const lamps=[],panes=[]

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
function bridge(root) {
  const z=(mainZ[1]+mainZ[-1])/2,half=2.14
  for(let x=-4.25;x<.8;x+=.22){
    box(root,wood,x,-.09,z,.32,.206,half*2,0)
    for(const s of [-1,1]){
      box(root,iron,x,-.16,z+s*half,.26,.28,.11)
      box(root,0xc84f34,x,.44,z+s*half,.25,.085,.09)
    }
  }
  for(let i=0;i<=8;i++){
    const x=-4.25+i*.63
    for(const s of [-1,1]){
      box(root,0xda5936,x,.22,z+s*half,.112,.55,.11)
      if(i%4===0)box(root,0x776b65,x,-.43,z+s*1.7,.4,.68,.38)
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
  const line=Math.abs(x)<throat[1]?platformZ.at(-1):mainZ[1]
  if(z>line)k=Math.min(k,Math.max(.42,(z-line-.7)/2.6))
  shades.push([x,z,2.4*k,2.25*k])
  const pine=rand()<.64
  cylinder(root,wood,x,.46*k,z,.088*k,.14*k,k).userData.solid=true
  if(pine) {
    const c=pick([0x207650,0x238956,0x218369,0x37994b,0x309254,0x3b9c68])
    for(let i=0;i<3;i++)cylinder(root,new T.Color(c).multiplyScalar(1+i*.126),x,(1+i*.47)*k,z,.036*k,(.73-.115*i)*k,1.18*k,8).userData.solid=true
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
function windows(root,x,y,z,n,gap=.86){
  for(let i=0;i<n;i++){
    const a=x+(i-(n-1)/2)*gap
    box(root,0x613c31,a,y,z,.6,.8,.07)
    box(root,0x95d6ec,a,y,z+.04,.47,.66,.045)
    panes.push([a,y,z+.07])
    box(root,0xffefd7,a,y,z+.08,.045,.7,.04)
    box(root,0xffffff,a,y+.04,z+.08,.5,.04,.04)
  }
}
function gable(root,color,x,y,z,w,d){
  for(const s of [-1,1]){
    box(root,color,x,y,z+s*d*.25,w,.16,d*.6).rotation.x=s*.5
    for(let a=-w/2+.15;a<w/2;a+=.27)box(root,new T.Color(color).multiplyScalar(.8),x+a,y+.09,z+s*d*.26,.035,.05,d*.58).rotation.x=s*.5
  }
  box(root,color,x,y+d*.155,z,w+.06,.13,.17)
}
function platform(root,z,depth){
  box(root,0x8e8179,0,.13,z,platformEnd*2,.26,depth)
  box(root,0xead3af,0,.28,z,platformEnd*2+.06,.1,depth+.04)
}
function edge(root,z){
  for(let x=-platformEnd+.15;x<platformEnd;x+=.21)box(root,0xffc04c,x,floorY+.01,z,.16,.03,.12)
}
function bench(root,x,z){
  box(root,wood,x,floorY+.24,z,.95,.08,.3)
  box(root,wood,x,floorY+.44,z-.15,.95,.2,.06)
  for(const s of [-1,1])box(root,iron,x+s*.36,floorY+.1,z,.07,.22,.26)
}
function lamp(root,x,z){
  cylinder(root,iron,x,floorY+.75,z,.04,.07,1.5)
  box(root,0xffedaa,x,floorY+1.55,z,.2,.26,.2)
  lamps.push([x,floorY+1.55,z])
  box(root,iron,x,floorY+1.72,z,.28,.08,.28)
}
// The station for one to four platforms. Two and three share an island.
export function stationHouse(root,count=4){
  const further=islands.slice(0,Math.floor(count/2))
  const red=0xf14732,z=-8.1
  shades.push([0,z,16,5])
  // Platform 1 in front of the building, the island for 2 and 3, and the far platform for 4.
  platform(root,-5.75,2.9)
  edge(root,-4.42)
  for(const z of further){
    platform(root,z,2.5)
    edge(root,z-1.13)
    for(const x of [0,3.45])lamp(root,x,z)
    for(const x of [-2.6,-1.1])bench(root,x,z)
  }
  if(count>2)edge(root,islands[0]+1.13)
  if(count===2)fence(root,-5.7,2.16,17,.709)
  if(count===4)fence(root,-5.7,9.02,17,.709)
  // Two wings and a taller booking hall with the clock.
  for(const s of [-1,1]){
    const x=s*3.5
    box(root,0xffe1ac,x,1.2,z,4.3,1.9,1.9)
    box(root,0xa06442,x,.5,z,4.36,.4,1.94)
    windows(root,x,1.35,z+.97,4,.98)
    gable(root,red,x,2.5,z,4.7,2.5)
    box(root,0x8d5543,x+s*1.1,2.9,z-.4,.38,.9,.38)
    box(root,0x784639,x+s*1.1,3.36,z-.4,.47,.16,.47)
  }
  box(root,0xffefc9,0,1.75,z+.12,2.7,3,2.3)
  box(root,0xa06442,0,.5,z+.12,2.76,.4,2.34)
  gable(root,red,0,3.6,z+.12,3.1,2.9)
  for(const s of [-1,1]){
    box(root,0x8d4935,s*1.3,1.75,z+1.28,.14,3,.1)
    windows(root,s*.86,1.35,z+1.28,1)
  }
  box(root,0x653f36,0,.95,z+1.28,.84,1.3,.08)
  box(root,0x82bed3,0,1.16,z+1.33,.62,.6,.04)
  box(root,red,0,.55,z+1.33,.62,.34,.05)
  box(root,0xffefc9,0,3.45,z+1.15,1.2,1.25,.4)
  for(const s of [-1,1])box(root,iron,s*.34,4.1,z+1.15,.9,.11,.66).rotation.z=-s*.55
  for(const x of [-4.9,-2.3,3.1])bench(root,x,-6.75)
  for(const x of [-5.9,5.1])lamp(root,x,-6.8)
  for(const [x,y,w] of [[1.6,.25,.5],[2.12,.25,.46],[1.85,.7,.44]])box(root,0xd99a55,x,floorY+y,-6.75,w,.44,.42,.1)
  // Footbridge from platform 1 to the other platforms.
  if(count===1)return
  const {x,foot,y}=footbridge,landings=footbridge.landings.slice(0,further.length+1),back=landings[0],front=landings.at(-1),mid=(back+front)/2,span=front-back
  box(root,0xb9774a,x,y-.07,mid,.84,.1,span+.8)
  for(const s of [-1,1]){
    box(root,0x2c7a68,x+s*.44,y+.2,mid,.06,.42,span+.8)
    box(root,0xffefc9,x+s*.44,y+.43,mid,.09,.06,span+.84)
  }
  for(const c of landings){
    for(const a of [-.36,.36])for(const b of [-.32,.32])box(root,0x2c7a68,x+a,y/2,c+b,.1,y,.1)
    const steps=9
    for(let i=0;i<steps;i++){
      const f=(i+.5)/steps
      box(root,0xd59352,x+.4+(foot-x-.3)*f,y-(y-floorY)*f-.06,c,.24,.08,.74)
    }
    const run=foot-x-.3,tilt=-Math.atan2(y-floorY,run)
    for(const b of [-.4,.4])box(root,0x2c7a68,x+.4+run/2,(y+floorY)/2+.12,c+b,Math.hypot(run,y-floorY),.28,.06).rotation.z=tilt
  }
}

function town(root){
  const road=0x81868a,curb=0xd3cbb3,z=-11.2
  box(root,curb,4,.018,z,70,.035,2.3)
  box(root,road,4,.041,z,70,.03,1.7)
  for(let i=-30;i<38;i++)box(root,0xf7efca,i,.063,z,.52,.017,.065)
  // Forecourt joining the road to the booking hall.
  box(root,curb,0,.02,-9.7,13,.036,1.3)
  model(root,'taxi',-7.6,.07,z+.42,.38,pi/2)
  model(root,'suv',8.4,.07,z-.42,.4,-pi/2)
  model(root,'sedan',13.4,.07,z+.42,.4,pi/2)
  for(const [i,n] of [...'kgmborkgm'].entries()){
    const x=-12.6+i*3.3
    box(root,0xb9d670,x,.02,-14.1,3.1,.042,3)
    model(root,'building-type-'+n,x,.04,-14.2,1.5,0,[0xe65f3c,0x479aa6,0xffae44][i%3])
    tree(root,x+1.55,-13,.72)
  }
  for(const x of [-9.4,9.7,15])lamp(root,x,-9.9)
  // Goods yard to the east.
  model(root,'water-tower',10.3,0,-7.2,1.5)
  model(root,'building-m',14.2,0,-7.4,1.5)
  model(root,'building-e',18.3,0,-7.3,1.6)
  model(root,'shipping-container-a',11.9,0,-5.3,.9)
  model(root,'shipping-container-b',16.1,0,-5.2,.9)
  fence(root,-13.2,-5.1,6)
  // Cottages behind the western fence.
  model(root,'building-type-o',-11.6,0,-7.4,1.5,0,0x479aa6)
  box(root,0xb9d670,-11.6,.01,-7.3,3.6,.03,3.4)
  // Fields, straw bales and houses in the foreground.
  for(let i=0;i<2;i++){
    const x=-5-i*5.5
    box(root,0xbd873b,x,.02,16,5.12,.04,5.14)
    for(let j=0;j<14;j++)box(root,pick(i?[0x91b947,0xb1c444]:[0xefbd37,0xffca43,0xf7b632]),x-2.38+j*.36,.11,16,.31,.18+rand()*.14,5.02)
    fence(root,x-2.5,13.2,8,.709)
  }
  for(const [x,b] of [[-6,14.2],[-5.9,15.2],[-3.4,14.8],[-9.4,15.1]]){
    const bale=cylinder(root,0xffde71,x,.56,b,.4,.4,.75,12);bale.rotation.z=pi/2
    for(const d of [-.22,.22])cylinder(root,0xd18b39,x+d,.56,b,.41,.41,.066,12).rotation.z=pi/2
  }
  for(let i=0;i<4;i++){
    const x=4+i*3.5
    model(root,'building-type-'+['m','b','o','k'][i],x,0,15.7,1.5,pi,[0xc55643,0x569cb2,0xf19a34][i%3])
    fence(root,x-1.36,13.8,4,.71)
    tree(root,x+1.7,15.2,.87)
  }
}
function riverside(root,scene) {
  // A low wooden jetty and a moored rowing boat upstream of the crossing.
  const z=-7.54,x=stream(z)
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
  for(const [x,z] of [[-14.3,-5.3],[-13.8,-4.7],[-12.6,8.4],[-13,11.6],[14.6,-4.3],[18.6,-3.6],[11.6,10.9],[17.6,6.5],[16.4,9],[-1,11.4]]){
    for(let j=0;j<5;j++){
      const r=.23+.16*Math.sin(j)
      rock(root,j%2?0x5ea13f:0x79b23c,x+.2*j,.15,z+Math.sin(j)*.17,r,r,r)
      box(root,j%2?0xffdf57:0xfff3d6,x+.19*j,.18+r,z+Math.sin(j)*.17,.09,.09,.09)
    }
  }
  return boat
}
function clear(x,z) {
  if(Math.abs(x-stream(z))<bank(z)+.68)return false
  if(z<-9.5&&z>-12.9||z<-12.5&&z>-16&&x>-14.6&&x<15.6)return false
  if(Math.abs(x)<9.4&&z<-3&&z>-12)return false
  if(Math.abs(x)<throat[1]+.6&&z>-5.1&&z<9.7)return false
  if(z>-2.1&&z<4.1)return false
  if(x>8.6&&x<20.6&&z<-4.4&&z>-9.6||x>-13.8&&x<-9.4&&z<-4.4&&z>-9.5)return false
  if(x<-2.2&&x>-13.3&&z>12.4&&z<18.8||x>2&&x<16.6&&z>13.2&&z<17.5)return false
  if(x>west-4.6&&x<west-1&&z<-6.4&&z>-8.8)return false
  return true
}
export function makeValley(scene) {
  const base=new T.Group(),land=new T.Group()
  land.position.x=west
  base.add(land)
  water(land)
  bridge(land)
  for(const s of [-1,1]){
    ;[mainZ[1],mainZ[-1]].forEach((main,j)=>{
      track(base,s<0?-50:throat[1],s<0?-throat[1]:50,()=>main)
      platformZ.forEach((_,i)=>track(base,s<0?-throat[1]:throat[0],s<0?-throat[0]:throat[1],x=>lineZ(main,i,x),.0011*(i+5*j)))
    })
  }
  platformZ.forEach(z=>track(base,-throat[0],throat[0],()=>z))
  stationHouse(base)
  town(base)
  const boat=riverside(base,scene)
  for(let i=0;i<2400;i++) {
    const x=rand()*78-46,z=rand()*46-23
    if(Math.abs(x-stream(z))<2.15)continue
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
  for(let x=-44;x<30;x+=1.15)for(let z=-23;z<22;z+=1.15){
    const a=x+rand()*.8,b=z+rand()*.8
    if(!clear(a,b) || rand()>.51+.23*Math.sin(x+z*.59))continue
    if(rand()<.17){
      const r=rand()*.5+.24
      rock(base,pick([0x969d86,0xa6ae99,0xb4b59a]),a,r*.14,b,r,r*.74,r*.86,rand())
    }else tree(base,a,b,.65+rand()*.58)
  }
  const trifles=landscape(base,scene)
  contactShadows(scene)
  boat.userData.moving=true
  return {boat,trifles}
}
