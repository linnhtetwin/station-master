import * as T from 'three'
import {loadModels,model,rock,mesh} from './objects.js'
import {makeValley} from './valley.js'
import {trainZ,advance,consist,steams,pitch} from './station.js'
import {Stand} from './stand.js'
import {Incidents} from './incidents.js'
import {Dressing} from './dressing.js'
import {Sky} from './sky.js'
import {Crowd} from './crowd.js'
import {Shadows} from './shadows.js'
import {Quality} from './quality.js'

export class World {
  constructor(canvas){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
    this.quality=new Quality()
    this.shadows=new Shadows(this.renderer,this.quality.now.shadows)
    this.trifles=[]
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=T.PCFShadowMap
    this.renderer.shadowMap.autoUpdate=false
    this.scene=new T.Scene()
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,140)
    this.haze=new T.Fog(0xbfe6f5,26,70)
    // Carries the fields to the horizon in platform views.
    this.horizon=mesh(this.scene,new T.PlaneGeometry(500,500).rotateX(-Math.PI/2),0x98d46b,0,-.3,0)
    this.horizon.castShadow=false
    this.hemisphere=new T.HemisphereLight(0xe2efff,0xffecf0,1.82)
    this.scene.add(this.hemisphere)
    this.air={dark:0,rain:0}
    const sun=new T.DirectionalLight(0xfff1d4,2.34)
    sun.position.set(-17,26,17)
    sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-28,right:28,top:25,bottom:-25,near:1,far:80})
    sun.shadow.normalBias=.027
    sun.shadow.bias=-.00025
    this.scene.add(sun)
    this.sun=sun
    this.units=new Map()
    this.simplify()
    this.reset()
  }
  // Draw with the amount of detail that suits this device.
  simplify(){
    const {ratio,shadows,plain}=this.quality.now
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,ratio))
    this.shadows.size=shadows
    for(const m of this.trifles)m.visible=!plain
    this.dirty=true
  }
  async load(){
    await Promise.all([loadModels(),document.fonts.load('600 60px Fredoka')])
    const {boat,trifles}=makeValley(this.scene)
    this.boat=boat
    this.trifles.push(...trifles)
    this.simplify()
    this.incidents=new Incidents(this.scene)
    this.dressing=new Dressing(this.scene)
    this.sky=new Sky(this.scene,this.hemisphere,this.sun)
    this.crowd=new Crowd(this.scene)
  }
  reset(){
    if(this.free)this.sky.shine(0,0)
    this.ride?.reset()
    this.standing?.reset()
    this.cx=0
    this.cz=this.free?(innerHeight>innerWidth*1.16?0:1.26):-.5
    this.zoom=1
    this.resize()
  }
  // The platform camera, while it is in use. Free build has cameras of its own.
  get standing(){return this.free?null:this.stand}
  // Stand on a platform, or go back to the view from above with null.
  visit(platform){
    this.stand=platform===null?null:new Stand(platform)
    this.dirty=true
  }
  // The part of the screen above the desk.
  get high(){return this.h-this.inset}
  resize(){
    this.w=innerWidth
    this.h=innerHeight
    this.renderer.setSize(this.w,this.h,false)
    // The desk covers the bottom of the screen, so the view is centred above it.
    this.inset=Math.max(...['desk','yard-desk'].map(id=>document.getElementById(id).getBoundingClientRect().height))
    this.portrait=!!this.free&&this.high>this.w*1.16
    // The title sits beside the station, or below it on a narrow screen.
    if(this.home&&!this.free){
      const narrow=this.w<=this.h
      if(narrow)this.inset=this.h-document.getElementById('welcome').getBoundingClientRect().top
      this.cx=narrow?0:-5.5
    }
    document.documentElement.style.setProperty('--desk',this.inset+'px')
    // Free build has its toolbar above the desk, so the map sits a little higher.
    this.middle=this.free?this.inset?this.high*.485:this.h/2:(this.h-this.inset)*.5+Math.min(22,this.h*.02)
    const tilt=(this.portrait?66:44)*Math.PI/180
    this.pitch=Math.sin(tilt)
    this.rise=Math.cos(tilt)
    this.base=Math.min(Math.max(this.w/37,this.w<670?17:18)*(this.home&&this.h>this.w?1.35:1),(this.h-this.inset)/16.4)
    if(this.free)this.base=this.portrait?Math.min(this.w/33,this.high/56):Math.min(this.w/44,this.high/(this.inset?31:30))
    this.adjust()
  }
  adjust(){
    this.scale=this.base*this.zoom
    const a=this.w/this.scale/2,b=this.h/this.scale/2
    const limitX=Math.max(0,(this.free?34:27)-(this.portrait?b/this.pitch:a))
    const limitZ=Math.max(0,(this.free?29:19)-(this.portrait?a:b/this.pitch))
    this.cx=T.MathUtils.clamp(this.cx,-limitX,limitX)
    this.cz=T.MathUtils.clamp(this.cz,-limitZ,limitZ)
    const cam=this.camera
    Object.assign(cam,{left:-a,right:a,top:this.middle/this.scale,bottom:(this.middle-this.h)/this.scale})
    cam.position.set(this.cx-(this.portrait?60*this.rise:0),60*this.pitch,this.cz+(this.portrait?0:60*this.rise))
    cam.lookAt(this.cx,0,this.cz)
    cam.updateProjectionMatrix()
    this.dirty=true
  }
  magnify(f,x=this.w/2,y=this.middle){
    const eye=this.ride??this.standing
    if(eye){
      eye.zoom(f)
      this.dirty=true
      return
    }
    const before=this.scale
    this.zoom=Math.max(.83,Math.min(this.free?4:2.2,this.zoom*f))
    const delta=before/(this.zoom*this.base)-1
    this.pan((x-this.w/2)*delta,(y-this.middle)*delta)
  }
  pan(dx,dy){
    const eye=this.ride??this.standing
    if(eye){
      eye.drag(dx,dy)
      this.dirty=true
      return
    }
    this.cx-=(this.portrait?-dy/this.pitch:dx)/this.scale
    this.cz-=(this.portrait?dx:dy/this.pitch)/this.scale
    this.adjust()
  }
  // Where a point on the ground is on the screen, seen from above.
  spot(x,z){
    return [this.w*.5+(this.portrait?z-this.cz:x-this.cx)*this.scale,this.middle+(this.portrait?this.cx-x:z-this.cz)*this.pitch*this.scale]
  }
  place(el,x,z,y=0,offset=0){
    const eye=this.ride??this.standing
    if(eye){
      const at=eye.project(x,y-offset/34,z,this.w,this.high)
      el.style.visibility=at?'':'hidden'
      if(!at)return
      el.style.left=Math.round(at.x)+'px'
      el.style.top=Math.round(at.y)+'px'
      el.style.transform='translate(-50%,-50%) scale('+Math.max(.6,Math.min(1,8/at.away)).toFixed(3)+')'
      return
    }
    el.style.visibility=''
    const size=Math.min(1,Math.max(.64,this.scale/31))
    const [u,ground]=this.spot(x,z),v=ground-y*this.rise*this.scale+offset*size
    el.style.left=Math.round(u)+'px'
    el.style.top=Math.round(v)+'px'
    el.style.transform='translate(-50%,-50%) scale('+size+')'
  }
  createTrain(t){
    const cars=consist(t.model).map(name=>model(this.scene,'train-'+name,0,.17,0,.718))
    for(const car of cars)car.userData.moving=true
    const steam=[]
    if(steams(t.model)){
      for(let i=0;i<5;i++) {
        const puff=rock(this.scene,i%2?0xfff7e5:0xfffdf6,0,0,0)
        puff.castShadow=false
        steam.push(puff)
      }
    }
    this.units.set(t,{cars,steam})
  }
  draw(game,now){
    this.standing?.aim(this.w,this.h-this.inset)
    this.boat.position.y=-.05+Math.sin(now*2)*.025
    this.boat.rotation.z=.055*Math.sin(now*1.7)
    for(const [t,unit] of this.units)if(!game.active.includes(t)){
      this.scene.remove(...unit.cars,...unit.steam)
      this.units.delete(t)
    }
    for(const t of game.active){
      if(!this.units.has(t))this.createTrain(t)
      const {cars,steam}=this.units.get(t)
      cars.forEach((car,i)=>{
        const s=advance(t,t.s,-.97-i*pitch)
        car.position.set(t.dir*s,.17,trainZ(t,s))
        car.rotation.y=Math.atan2(.78*t.dir,trainZ(t,s+.39)-trainZ(t,s-.39))
      })
      steam.forEach((p,i)=>{
        const f=(i/steam.length+now*.34)%1
        const s=advance(t,t.s,-.46-f*1.9)
        p.position.set(t.dir*(s-.48*f),1.3+f*1.95,trainZ(t,s)-.15*f)
        p.scale.setScalar((.16+.22*f)*Math.min(1,(1-f)*4))
        p.rotation.y=f*3
      })
    }
    this.crowd.draw([...game.visitors,...game.active.concat(game.waiting.filter(t=>t.phase==='scheduled')).flatMap(t=>t.people)],now,this.air.rain)
    this.incidents.draw(game.closure,now)
    this.dressing.draw(game,this.sky.lit??0)
    const eye=this.standing,high=this.h-this.inset
    this.sky.draw(game,this.air,eye)
    this.scene.background=eye?this.sky.color:this.sky.field
    this.haze.color.copy(this.sky.color)
    this.scene.fog=eye?this.haze:null
    this.horizon.visible=!!eye
    // From a platform, only the part of the screen above the desk is drawn.
    this.renderer.setViewport(0,eye?this.inset:0,this.w,eye?high:this.h)
    this.shadows.render(this.scene,this.sun,eye?eye.camera:this.camera)
    this.dirty=false
  }
}
