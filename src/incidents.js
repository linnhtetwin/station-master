import * as T from 'three'
import {box,cylinder,mesh,bake} from './objects.js'
import {platformZ,platformEnd} from './station.js'

const ball=new T.SphereGeometry(1,12,9)
function duck(size,body){
  const g=new T.Group()
  mesh(g,ball,body,0,.2,0,.24,.17,.17)
  mesh(g,ball,body,-.2,.27,0,.1,.08,.09)
  mesh(g,ball,body===0xfffdf3?body:0xffdf57,.17,.42,0,.12,.12,.11)
  box(g,0xff9a2e,.31,.4,0,.13,.045,.12)
  for(const s of [-1,1]){
    box(g,0x26323b,.235,.455,s*.075,.04,.04,.03)
    box(g,0xff9a2e,.02,.04,s*.07,.1,.08,.05)
  }
  bake(g)
  g.scale.setScalar(size)
  return g
}
function barrier(x){
  const g=new T.Group()
  for(const s of [-1,1])box(g,0xf7f2e4,x,.42,s*.58,.1,.55,.1)
  for(let i=0;i<7;i++)box(g,i%2?0xfffaf0:0xe8402f,x,.66,(i-3)*.2,.08,.2,.2)
  for(const s of [-1,1])cylinder(g,0xffb52e,x,.8,s*.58,.07,.07,.1)
  return g
}
function worker(x,z){
  const g=new T.Group()
  cylinder(g,0xff8a1f,0,.27,0,.1,.15,.42)
  cylinder(g,0xfff3b0,0,.3,0,.135,.14,.06)
  mesh(g,ball,0xd99e6c,0,.57,0,.11,.11,.11)
  cylinder(g,0xffd23e,0,.65,0,.07,.13,.09,12)
  box(g,0x885137,.22,.33,0,.05,.62,.05).rotation.z=-.5
  bake(g)
  g.position.set(x,.17,z)
  return g
}
// Two straights joined by half circles, walked at a steady pace.
const straight=4.4,bend=.25,half=straight+Math.PI*bend
function loop(distance){
  const d=((distance%(half*2))+half*2)%(half*2),side=d<half?1:-1,along=d%half
  if(along<straight)return [side*(along-straight/2),side*bend,side>0?0:Math.PI]
  const a=(along-straight)/bend
  return [side*(straight/2+bend*Math.sin(a)),side*bend*Math.cos(a),(side>0?0:Math.PI)+a]
}
// Things that close a platform for a while: a duck family, or a repair gang.
export class Incidents {
  constructor(scene){
    this.group=new T.Group()
    this.ducks=[duck(1.25,0xfffdf3),...Array.from({length:5},()=>duck(.72,0xffdf57))]
    this.repairs=new T.Group()
    const fixed=new T.Group()
    fixed.add(barrier(-platformEnd+1.6),barrier(platformEnd-1.6))
    for(const x of [-1.9,1.9])for(const z of [-.3,.3]){
      cylinder(fixed,0xff7a2a,x,.34,z,.03,.11,.34)
      cylinder(fixed,0xfffaf0,x,.36,z,.06,.085,.08)
    }
    box(fixed,0x995e40,.9,.24,.1,1.3,.12,.24,.5)
    bake(fixed)
    this.workers=[worker(-.9,-.2),worker(.1,.25)]
    this.repairs.add(fixed,...this.workers)
    this.group.add(...this.ducks,this.repairs)
    this.group.visible=false
    this.group.userData.moving=true
    scene.add(this.group)
  }
  draw(closure,now){
    this.group.visible=!!closure
    if(!closure)return
    const ducks=closure.reason==='ducks'
    this.group.position.z=platformZ[closure.platform]
    this.repairs.visible=!ducks
    this.ducks.forEach((d,i)=>{
      d.visible=ducks
      // The family waddles round a long loop between the rails, in single file.
      const [x,z,turn]=loop(now*.8-(i?.25+i*.47:0)),step=Math.sin(now*9+i*1.7)
      d.position.set(x,.17+Math.abs(step)*.025,z)
      d.rotation.set(step*.12,turn,0)
    })
    this.workers.forEach((w,i)=>{w.rotation.z=Math.sin(now*5+i*2)*.16})
  }
}
