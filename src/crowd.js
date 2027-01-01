import * as T from 'three'
import {covered} from './weather.js'

const coats=[0xe8513f,0x2f86d6,0xf3a01e,0x3fae78,0x8a5cc2,0xf2f0e4,0x2e4057,0xe57ba5]
const skins=[0xf6cfa5,0xd99e6c,0x8f5a3a,0xf0bd8e]
const most=160

// The passengers at a station, with umbrellas for the rain.
export class Crowd {
  constructor(root){
    const white=new T.MeshLambertMaterial()
    this.bodies=new T.InstancedMesh(new T.CylinderGeometry(.085,.135,.36,8).translate(0,.18,0),white,most)
    this.heads=new T.InstancedMesh(new T.SphereGeometry(.105,10,8).translate(0,.45,0),white,most)
    this.umbrellas=new T.InstancedMesh(new T.ConeGeometry(.29,.15,8).translate(0,.73,0),white,most)
    for(const m of [this.bodies,this.heads,this.umbrellas]){
      m.castShadow=m.userData.moving=true
      m.frustumCulled=false
      m.count=0
      root.add(m)
    }
  }
  draw(people,now,rain=0){
    const spot=new T.Object3D(),color=new T.Color()
    let n=0
    for(const p of people){
      if(p.state==='in'||p.delay>0||n>=most)continue
      const [x,y,z]=p.at,moving=p.path.length>0
      spot.position.set(x,y+(moving?Math.abs(Math.sin(now*11+p.look))*.07:0),z)
      spot.rotation.z=moving?Math.sin(now*11+p.look)*.09:0
      spot.scale.setScalar(.95+p.look%4*.07)
      spot.updateMatrix()
      for(const [m,set] of [[this.bodies,coats],[this.heads,skins]]){
        m.setMatrixAt(n,spot.matrix)
        m.setColorAt(n,color.set(set[p.look%set.length]))
      }
      // Umbrellas go up in the rain, except under a roof.
      spot.scale.multiplyScalar(rain>.25&&!covered(x,z)?1:0)
      spot.updateMatrix()
      this.umbrellas.setMatrixAt(n,spot.matrix)
      this.umbrellas.setColorAt(n,color.set(coats[(p.look*3+2)%coats.length]))
      n++
    }
    for(const m of [this.bodies,this.heads,this.umbrellas]){
      m.count=n
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
  }
}
