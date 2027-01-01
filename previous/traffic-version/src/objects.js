import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const files=import.meta.glob('../assets/*/*.glb',{query:'?url',import:'default',eager:true})
const maps=import.meta.glob('../assets/*/*.png',{query:'?url',import:'default',eager:true})
const models={}
const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const cube=new T.BoxGeometry()
const poly=new T.DodecahedronGeometry(1)
const paints=new Map()
export function paint(c){
  if(!paints.has(c))paints.set(c,new T.MeshLambertMaterial({color:c,side:T.DoubleSide}))
  return paints.get(c)
}
export function mesh(root,geo,c,x,y,z,dx=1,dy=1,dz=1,rot=0){
  const m=new T.Mesh(geo, c.isMaterial?c:paint(c))
  m.position.set(x,y,z)
  m.scale.set(dx,dy,dz)
  m.rotation.y=rot
  m.castShadow=m.receiveShadow=true
  root.add(m)
  return m
}
export const box=(root,c,...args)=>mesh(root,cube,c,...args)
export const rock=(root,c,...args)=>mesh(root,poly,c,...args)
export function cylinder(root,c,x,y,z,top,base,h,n=8){
  return mesh(root,new T.CylinderGeometry(top,base,h,n),c,x,y,z)
}

function geometry(m) {
  const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
  g.applyMatrix4(m.matrixWorld)
  if(!g.attributes.color){
    const colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)m.material.color.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
  }
  for(const attr of Object.keys(g.attributes))if(!['position','normal','color'].includes(attr))g.deleteAttribute(attr)
  return g
}
export function bake(group) {
  group.updateMatrixWorld(true)
  const parts=[]
  group.traverse(m=>{if(m.isMesh)parts.push(geometry(m))})
  const merged=mergeGeometries(parts)
  parts.forEach(g=>g.dispose())
  group.clear()
  return mesh(group,merged,material,0,0,0)
}
export async function loadModels(){
  const textures={}
  for(const [path,url] of Object.entries(maps)){
    const image=new Image()
    image.src=url
    await image.decode()
    const canvas=document.createElement('canvas')
    canvas.width=image.width; canvas.height=image.height
    const ctx=canvas.getContext('2d')
    ctx.drawImage(image,0,0)
    textures[path.split('/')[2]]={pixels:ctx.getImageData(0,0,image.width,image.height).data,w:image.width,h:image.height}
  }
  await Promise.all(Object.entries(files).map(async ([path,url])=>{
    const kit=path.split('/')[2]
    const manager=new T.LoadingManager().setURLModifier(p=>p.endsWith('.png')?maps['../assets/'+kit+'/colormap.png']:p)
    const loader=new GLTFLoader(manager)
    const {scene}=await loader.parseAsync(await (await fetch(url)).arrayBuffer(),'')
    const {pixels,w,h}=textures[kit]
    scene.traverse(m=>{
      if(!m.isMesh)return
      const uv=m.geometry.attributes.uv
      const colors=new Float32Array(uv.count*3)
      for(let i=0;i<uv.count;i++){
        const j=4*((Math.floor(uv.getX(i)*w)%w)+(Math.floor(uv.getY(i)*h)%h)*w)
        const c=new T.Color().setRGB(pixels[j]/255,pixels[j+1]/255,pixels[j+2]/255,T.SRGBColorSpace)
        colors.set([c.r,c.g,c.b],i*3)
      }
      m.geometry.setAttribute('color',new T.BufferAttribute(colors,3))
    })
    const m=bake(scene)
    m.geometry.computeBoundingBox()
    const bb=m.geometry.boundingBox, center=bb.getCenter(new T.Vector3())
    m.geometry.translate(-center.x,-bb.min.y,-center.z)
    models[path.split('/').pop().slice(0,-4)]=m
  }))
}
export function model(root,name,x,y,z,scale,rot=0,roof){
  const m=models[name].clone()
  if(roof){
    m.geometry=m.geometry.clone()
    const c=m.geometry.attributes.color
    for(let i=0;i<c.count;i++) if(c.getY(i)>c.getX(i)*1.9 && c.getY(i)>c.getZ(i)*1.12) {
      const color=new T.Color(roof).multiplyScalar(.68+c.getY(i)*.65)
      c.setXYZ(i,color.r,color.g,color.b)
    }
  }
  m.position.set(x,y,z)
  m.scale.setScalar(scale)
  m.rotation.y=rot
  root.add(m)
  return m
}
