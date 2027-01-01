import * as T from 'three'
import {Ride} from './ride.js'
import {floorY} from './station.js'

const clamp=T.MathUtils.clamp
// Where the stationmaster stands on each platform, and which way they face at first.
const spots=[[-5.3,-5.5,1.2],[-5.3,.9,1.95],[-5.3,1,1.15],[-5.3,7.5,1.95]]

// A camera at eye level on a platform. It stays put and looks around.
export class Stand extends Ride {
  // The station in Free build is a little smaller and can be anywhere on the map.
  constructor(platform,toWorld=(...at)=>at){
    super()
    this.platform=platform
    this.view='stand'
    const [x,z]=spots[platform]
    this.camera.position.set(...toWorld(x,floorY+.86,z))
  }
  reset(){
    this.yaw=0
    this.tilt=-.03
    this.field=1
  }
  drag(dx,dy){
    this.yaw+=dx*.005/this.field
    this.tilt=clamp(this.tilt+dy*.004/this.field,-.75,.7)
  }
  zoom(f){this.field=clamp(this.field*f,.8,3)}
  aim(width,height){
    const c=this.camera,p=c.position,a=spots[this.platform][2]+this.yaw
    c.aspect=width/height
    // Keep a wide outlook on narrow screens without bending tall ones too far.
    c.fov=clamp(2*Math.atan(Math.tan(.7)/c.aspect)*180/Math.PI,38,66)/this.field
    c.updateProjectionMatrix()
    c.lookAt(p.x+Math.sin(a)*Math.cos(this.tilt),p.y+Math.sin(this.tilt),p.z+Math.cos(a)*Math.cos(this.tilt))
    c.updateMatrixWorld()
  }
}
