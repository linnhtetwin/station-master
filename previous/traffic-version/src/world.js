import * as T from 'three'
import {loadModels,model,rock} from './objects.js'
import {makeValley} from './valley.js'
import {position,advanceX,trains,steams} from './railway.js'

export class World {
  constructor(canvas){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75))
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=T.PCFShadowMap
    this.renderer.shadowMap.autoUpdate=false
    this.scene=new T.Scene()
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,140)
    this.scene.background=new T.Color(0xa7da76)
    this.scene.add(new T.HemisphereLight(0xe2efff,0xffecf0,1.82))
    const sun=new T.DirectionalLight(0xfff1d4,2.34)
    sun.position.set(-17,26,17)
    sun.castShadow=true
    sun.shadow.mapSize.set(2048,2048)
    Object.assign(sun.shadow.camera,{left:-24,right:24,top:23,bottom:-23,near:1,far:75})
    sun.shadow.normalBias=.027
    sun.shadow.bias=-.00025
    this.scene.add(sun)
    this.units=new Map()
    this.reset()
  }
  async load(){
    await loadModels()
    const {branches,boat}=makeValley(this.scene)
    this.branches=branches
    this.boat=boat
  }
  reset(){
    this.ride?.reset()
    this.cx=0
    this.cz=this.free?(innerHeight>innerWidth*1.16?0:1.26):-1.32
    this.zoom=1
    this.resize()
  }
  resize(){
    this.w=innerWidth
    this.h=innerHeight
    this.renderer.setSize(this.w,this.h,false)
    this.portrait=this.h>this.w*1.16
    const tilt=(this.portrait?66:44)*Math.PI/180
    this.pitch=Math.sin(tilt)
    this.rise=Math.cos(tilt)
    this.base=this.portrait?Math.min(this.w/21.5,this.h/38):Math.min(this.w/35,this.h/20.55)
    if(this.free)this.base=this.portrait?Math.min(this.w/33,this.h/56):Math.min(this.w/44,this.h/30)
    this.adjust()
  }
  adjust(){
    this.scale=this.base*this.zoom
    const a=this.w/this.scale/2,b=this.h/this.scale/2
    const limitX=Math.max(0,(this.free?34:27)-(this.portrait?b/this.pitch:a))
    const limitZ=Math.max(0,(this.free?29:21)-(this.portrait?a:b/this.pitch))
    this.cx=T.MathUtils.clamp(this.cx,-limitX,limitX)
    this.cz=T.MathUtils.clamp(this.cz,-limitZ,limitZ)
    const cam=this.camera
    Object.assign(cam,{left:-a,right:a,top:b,bottom:-b})
    cam.position.set(this.cx-(this.portrait?60*this.rise:0),60*this.pitch,this.cz+(this.portrait?0:60*this.rise))
    cam.lookAt(this.cx,0,this.cz)
    cam.updateProjectionMatrix()
    this.dirty=true
  }
  magnify(f,x=this.w/2,y=this.h/2){
    if(this.ride){
      this.ride.zoom(f)
      this.dirty=true
      return
    }
    const before=this.scale
    this.zoom=Math.max(.83,Math.min(this.free?4:2.2,this.zoom*f))
    const delta=before/(this.zoom*this.base)-1
    this.pan((x-this.w/2)*delta,(y-this.h/2)*delta)
  }
  pan(dx,dy){
    if(this.ride){
      this.ride.drag(dx,dy)
      this.dirty=true
      return
    }
    this.cx-=(this.portrait?-dy/this.pitch:dx)/this.scale
    this.cz-=(this.portrait?dx:dy/this.pitch)/this.scale
    this.adjust()
  }
  place(el,x,z,y=0,offset=0){
    const size=Math.min(1,Math.max(.64,this.scale/31))
    const u=this.w*.5+(this.portrait?z-this.cz:x-this.cx)*this.scale
    const v=this.h*.5+((this.portrait?this.cx-x:z-this.cz)*this.pitch-y*this.rise)*this.scale+offset*size
    el.style.left=Math.round(u)+'px'
    el.style.top=Math.round(v)+'px'
    el.style.transform='translate(-50%,-50%) scale('+size+')'
  }
  createTrain(t){
    const cars=trains[t.model].map(name=>model(this.scene,'train-'+name,0,.17,0,.718))
    const steam=[]
    if(steams(t)){
      for(let i=0;i<5;i++) {
        const puff=rock(this.scene,i%2?0xfff7e5:0xfffdf6,0,0,0)
        puff.castShadow=false
        steam.push(puff)
      }
    }
    this.units.set(t,{cars,steam})
  }
  draw(game,now){
    this.boat.position.y=-.05+Math.sin(now*2)*.025
    this.boat.rotation.z=.055*Math.sin(now*1.7)
    for(const [t,unit] of this.units)if(!game.active.includes(t)){
      this.scene.remove(...unit.cars,...unit.steam)
      this.units.delete(t)
    }
    this.branches.forEach((m,i)=>m.visible=game.built[i])
    for(const t of game.active){
      if(!this.units.has(t))this.createTrain(t)
      const {cars,steam}=this.units.get(t)
      cars.forEach((car,i)=>{
        const x=advanceX(t,t.x,-.93-i*1.94)
        const z=position(t,x)
        car.position.set(x,.17,z)
        const dz=position(t,x+.39)-position(t,x-.39)
        car.rotation.y=Math.atan2(.78,dz)
      })
      steam.forEach((p,i)=>{
        const f=(i/steam.length+now*.34)%1
        const x=advanceX(t,t.x,-.46-f*1.9)
        p.position.set(x-.48*f,1.3+f*1.95,position(t,x)-.15*f)
        p.scale.setScalar((.16+.22*f)*Math.min(1,(1-f)*4))
        p.rotation.y=f*3
      })
    }
    this.renderer.shadowMap.needsUpdate=true
    this.renderer.render(this.scene,this.camera)
    this.dirty=false
  }
}
