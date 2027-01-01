import * as T from 'three'

const clamp=T.MathUtils.clamp
const turnTo=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))

// A camera at track level. Follow trails the front of the train, cab looks out of it.
export class Ride {
  constructor(){
    this.camera=new T.PerspectiveCamera(50,1,.06,160)
    this.view='follow'
    this.train=0
    this.duck=0
    this.at=new T.Vector3()
    this.reset()
  }
  reset(){
    this.yaw=0
    this.pitch=.46
    this.distance=5.4
    this.heading=null
  }
  board(train){
    this.train=train
    this.heading=null
  }
  look(view){
    this.view=view
    this.reset()
  }
  drag(dx,dy){
    this.yaw-=dx*.006
    this.pitch=clamp(this.pitch+dy*.004,.1,1.3)
    if(this.view==='cab')this.yaw=clamp(this.yaw,-1.9,1.9)
  }
  zoom(f){this.distance=clamp(this.distance/f,2.6,16)}
  // Whether a bridge or tunnel hangs over the line between the camera and the train.
  overhead(roofs,sin,cos){
    const {x,y,z}=this.at
    return roofs.some(([a,b,c])=>{
      if(c-y<1.2)return false
      const along=(a-x)*sin+(b-z)*cos,aside=(a-x)*cos-(b-z)*sin
      return Math.abs(aside)<1.3&&along<3&&along>-this.distance-1.6
    })
  }
  update(places,backward,dt,width,height,roofs=[]){
    // When a train backs up, its last carriage leads.
    const lead=backward?places.at(-1):places[0]
    const heading=lead.angle+(backward?Math.PI:0)
    const cut=this.heading===null||this.view==='cab'&&this.backward!==backward
    this.backward=backward
    if(cut){
      this.heading=heading
      this.at.set(lead.x,lead.y??0,lead.z)
    }else{
      const cab=this.view==='cab',most=dt*(cab?9:2.2)
      this.heading+=clamp(turnTo(this.heading,heading)*(1-Math.exp(-dt*(cab?9:3))),-most,most)
      // Limit the speed so the camera swings gently to the far end of a reversing train.
      const step=new T.Vector3(lead.x,lead.y??0,lead.z).sub(this.at)
      if(!cab)step.multiplyScalar(1-Math.exp(-dt*6)).clampLength(0,dt*9)
      this.at.add(step)
    }
    const c=this.camera,{x,y,z}=this.at
    c.aspect=width/height
    c.fov=c.aspect<1?68:50
    c.updateProjectionMatrix()
    const a=this.heading+this.yaw,sin=Math.sin(a),cos=Math.cos(a)
    if(this.view==='cab'){
      const nose=.86
      const slope=Math.tan((lead.slope??0)*(backward?-1:1))
      c.position.set(x+nose*Math.sin(this.heading),y+.98+nose*slope,z+nose*Math.cos(this.heading))
      c.lookAt(c.position.x+sin,c.position.y-(this.pitch-.38)+slope*Math.cos(this.yaw),c.position.z+cos)
    }else{
      // Duck under anything overhead, staying just above the carriage roofs.
      const low=this.overhead(roofs,sin,cos)?1:0
      this.duck=cut?low:this.duck+(low-this.duck)*(1-Math.exp(-dt*4))
      const pitch=T.MathUtils.lerp(this.pitch,Math.min(this.pitch,Math.asin(.56/this.distance)),this.duck)
      const back=this.distance*Math.cos(pitch)
      c.position.set(x-back*sin,y+.7+this.distance*Math.sin(pitch),z-back*cos)
      c.lookAt(x+sin*.9,y+.7,z+cos*.9)
    }
    c.updateMatrixWorld()
  }
  // Screen position of a point, or null when it is behind the camera or far away.
  project(x,y,z,width,height){
    const p=new T.Vector3(x,y,z)
    const away=p.distanceTo(this.camera.position)
    p.applyMatrix4(this.camera.matrixWorldInverse)
    if(p.z>-.4||away>26)return null
    p.applyMatrix4(this.camera.projectionMatrix)
    return {x:(p.x+1)*width/2,y:(1-p.y)*height/2,away}
  }
}
