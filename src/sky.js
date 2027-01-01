import * as T from 'three'
import {floorY,platformEnd,platformZ,islands,advance,trainZ} from './station.js'
import {roofs,covered} from './weather.js'
import {lamps,panes} from './valley.js'

const pi=Math.PI,drops=1200,rings=130
const noise=n=>{const s=Math.sin(n*127.1+11.7)*43758.5453;return s-Math.floor(s)}
const wrap=(v,n)=>((v%n)+n)%n
// Colours from day through sunset to night, evenly spaced.
const ramp=(...c)=>{
  const stops=c.map(x=>new T.Color(x)),last=stops.length-1
  return (k,to)=>{
    const i=Math.min(last-1,Math.floor(k*last))
    return to.lerpColors(stops[i],stops[i+1],k*last-i)
  }
}
const sunlight=ramp(0xfff1d4,0xffa86b,0x8fa6ff),above=ramp(0xe2efff,0xdcc3dc,0x7f95dd),below=ramp(0xffecf0,0xe2b6a4,0x6a6390)
const heavens=ramp(0xbfe6f5,0xf3bd97,0x77689c,0x2a3a68),fields=ramp(0xa7da76,0x8aa564,0x2f4a4c)
const grey=new T.Color(0x93a5ae),slate=new T.Color(0x2b3546),mix=new T.Color()

function glow(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'rgba(255,255,255,1)')
  g.addColorStop(.35,'rgba(255,255,255,.42)')
  g.addColorStop(1,'rgba(255,255,255,0)')
  ctx.fillStyle=g
  ctx.fillRect(0,0,64,64)
  return new T.CanvasTexture(canvas)
}
const light=(color,map)=>new T.MeshBasicMaterial({color,map,transparent:true,opacity:0,depthWrite:false,fog:false,blending:T.AdditiveBlending})
function batch(geometry,material,places){
  const m=new T.InstancedMesh(geometry,material,places.length),spot=new T.Object3D()
  places.forEach(([x,y,z,w,h,d],i)=>{
    spot.position.set(x,y,z)
    spot.scale.set(w,h,d)
    spot.updateMatrix()
    m.setMatrixAt(i,spot.matrix)
  })
  m.frustumCulled=false
  return m
}
// Daylight, lamplight and rain over the station.
export class Sky {
  constructor(scene,hemisphere,sun){
    this.scene=scene
    this.hemisphere=hemisphere
    this.sun=sun
    this.color=new T.Color()
    this.field=new T.Color()
    const soft=glow(),flat=new T.PlaneGeometry(1,1).rotateX(-pi/2)
    this.bulbs=[]
    for(const [a,b,,front] of roofs.slice(0,2))for(let x=a+.35;x<b;x+=.72)this.bulbs.push([x,1.93,front-.06])
    for(let x=-5.8;x<-4;x+=.56)for(const z of [.12,1.88,6.72])this.bulbs.push([x,1.97,z])
    // Lanterns, bulbs and windows that light up.
    this.lanterns=batch(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffdf94,transparent:true,opacity:0,fog:false}),lamps.map(([x,y,z])=>[x,y,z,.215,.25,.215]))
    this.fairy=batch(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xfff0b8,fog:false}),this.bulbs.map(b=>[...b,.045,.045,.045]))
    this.windows=batch(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xffca6b,transparent:true,opacity:0,depthWrite:false}),panes.map(([x,y,z])=>[x,y,z,.47,.66,1]))
    // Pools of light on the ground below them.
    this.pools=batch(flat,light(0xffb04f,soft),[
      ...lamps.map(([x,,z])=>[x,z<-9?.075:floorY+.02,z,4,1,3.4]),
      ...roofs.map(([a,b,c,d])=>[(a+b)/2,floorY+.025,(c+d)/2+.5,(b-a)*1.5,1,3.2])
    ])
    this.halos=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([...lamps,...this.bulbs].flat(),3)),
      new T.PointsMaterial({color:0xffb860,map:soft,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false,sizeAttenuation:false}))
    this.halos.frustumCulled=false
    this.near=[[-3.4,1.7,-5.3],[2.6,1.7,-5],[0,1.8,1],[0,1.8,7.6]].map(([x,y,z])=>{
      const p=new T.PointLight(0xffb868,0,7,1.6)
      p.position.set(x,y,z)
      return p
    })
    // Grouped, so Free build copies only the sun and sky lights.
    const lamplight=new T.Group()
    lamplight.add(...this.near)
    this.lamplight=lamplight
    // One headlamp and beam for each train that could be in view.
    this.beams=Array.from({length:7},()=>{
      const g=new T.Group(),beam=new T.Mesh(flat,light(0xffe3a0,soft)),lamp=new T.Mesh(new T.SphereGeometry(.09,10,8),new T.MeshBasicMaterial({color:0xfff6d2,fog:false}))
      beam.scale.set(6.5,1,2.2)
      beam.position.set(2.5,.24,0)
      lamp.position.set(.02,.72,0)
      g.add(beam,lamp)
      g.beam=beam
      return g
    })
    this.rain=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(drops*6),3)),
      new T.LineBasicMaterial({color:0xe3f2fb,transparent:true,opacity:0,depthWrite:false,fog:false}))
    this.rain.frustumCulled=false
    this.splashes=new T.InstancedMesh(new T.RingGeometry(.7,1,12).rotateX(-pi/2),new T.MeshBasicMaterial({color:0xeaf6fc,transparent:true,opacity:0,depthWrite:false}),rings)
    this.splashes.frustumCulled=false
    this.puddles=batch(new T.CircleGeometry(1,18).rotateX(-pi/2),new T.MeshBasicMaterial({color:0xa9c6d6,transparent:true,opacity:0,depthWrite:false}),
      [[-.6,-4.85,.62,.2],[1,-5.5,.45,.22],[4.9,-4.8,.5,.18],[-3.4,.35,.5,.17],[-.4,1.6,.7,.19],[2.4,.3,.55,.16],[4.9,1.5,.42,.2],[-3,6.9,.5,.17],[1.1,8.2,.65,.19],[4.8,7.1,.45,.18]].map(([x,z,w,d])=>[x,floorY+.012,z,w,1,d]))
    scene.add(this.lanterns,this.fairy,this.windows,this.pools,this.halos,lamplight,...this.beams,this.rain,this.splashes,this.puddles)
    this.spot=new T.Object3D()
  }
  // Light for the time of day. Free build borrows these lights, always at noon.
  shine(dark,rain){
    sunlight(dark,this.sun.color)
    above(dark,this.hemisphere.color)
    below(dark,this.hemisphere.groundColor)
    this.sun.intensity=T.MathUtils.lerp(2.34,.5,dark)*(1-.62*rain)
    this.hemisphere.intensity=T.MathUtils.lerp(1.82,.95,dark)*(1-.1*rain)
    mix.lerpColors(grey,slate,dark)
    heavens(dark,this.color).lerp(mix,rain*.8)
    fields(dark,this.field).lerp(mix,rain*.3)
  }
  draw(game,{dark,rain},eye){
    this.shine(dark,rain)
    // Lamps come on as the light goes, and on gloomy wet days too.
    const lit=T.MathUtils.smoothstep(Math.max(dark,rain*.42),.22,.6),deep=T.MathUtils.smoothstep(dark,.2,.85)
    this.lit=lit
    this.lanterns.material.opacity=lit
    this.windows.material.opacity=lit*.9
    this.fairy.visible=lit>.02
    this.halos.material.opacity=lit*(.25+.45*deep)
    this.halos.material.size=eye?34:26
    this.pools.material.opacity=lit*(.1+.38*deep)
    this.lamplight.visible=this.pools.visible=this.halos.visible=lit>.02
    for(const p of this.near)p.intensity=lit*(1+5*deep)
    const running=game.active
    this.beams.forEach((g,i)=>{
      const t=running[i]
      g.visible=!!t&&lit>.02
      if(!g.visible)return
      const s=advance(t,t.s,-.06),z=trainZ(t,s)
      g.position.set(t.dir*s,0,z)
      g.rotation.y=-Math.atan2(trainZ(t,s+.3)-trainZ(t,s-.3),.6*t.dir)
      g.beam.material.opacity=lit*(.12+.5*deep)
    })
    this.rain.visible=this.splashes.visible=this.puddles.visible=rain>.02
    if(rain>.02)this.fall(performance.now()/1000,rain,eye)
  }
  fall(now,rain,eye){
    // From above the rain covers the whole scene. On a platform it surrounds the camera.
    const near=!!eye,w=near?17:52,d=near?17:36,h=near?7:11
    const [cx,cz]=near?[eye.camera.position.x+4,eye.camera.position.z]:[0,0]
    const p=this.rain.geometry.attributes.position,a=p.array,long=near?.34:.62,count=Math.round(drops*Math.min(1,rain+.15))
    for(let i=0;i<drops;i++){
      const y=wrap(noise(i+.3)*h-now*(11+3*noise(i+.6)),h)
      const x=cx-w/2+wrap(noise(i)*w+y*.09,w),z=cz-d/2+noise(i+.9)*d
      const dry=i>=count||y<2.2&&covered(x,z)||near&&Math.hypot(x-eye.camera.position.x,z-eye.camera.position.z)<.9
      const k=i*6
      a[k]=x;a[k+1]=y;a[k+2]=z
      a[k+3]=dry?x:x+long*.09;a[k+4]=dry?y:y+long;a[k+5]=z
    }
    p.needsUpdate=true
    this.rain.material.opacity=(near?.5:.55)*(.5+.5*rain)
    for(let i=0;i<rings;i++){
      const beat=now*1.7+noise(i+.2)*9,turn=Math.floor(beat),f=beat-turn,n=i*13.7+turn*3.1
      const x=(noise(n)-.5)*(near?14:36),z=-7+noise(n+.5)*19
      const raised=Math.abs(x)<platformEnd&&(z<-4.35||islands.some(c=>Math.abs(z-c)<1.2))
      const rails=platformZ.some(line=>Math.abs(z-line)<.5)
      this.spot.position.set(x,raised?floorY+.02:rails?.2:.07,z)
      this.spot.scale.setScalar(covered(x,z)||noise(n+.7)>rain?0:.03+.13*f)
      this.spot.updateMatrix()
      this.splashes.setMatrixAt(i,this.spot.matrix)
    }
    this.splashes.instanceMatrix.needsUpdate=true
    this.splashes.material.opacity=.5*rain
    this.puddles.material.opacity=.4*rain
  }
}
