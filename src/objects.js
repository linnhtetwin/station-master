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
  const g=m.geometry.clone()
  // Corners shared between triangles are stored and worked out only once.
  if(!g.index)g.setIndex([...Array(g.attributes.position.count).keys()])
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
  if(!parts.length)return group
  const merged=mergeGeometries(parts)
  parts.forEach(g=>g.dispose())
  group.clear()
  return mesh(group,merged,material,0,0,0)
}
// Scenery that is seen from above and never moves. It is split into squares, so that those
// out of view are skipped. The tiniest pieces are kept apart, so that they can be left out.
const square=13
export function landscape(root,scene){
  root.updateMatrixWorld(true)
  const groups=new Map(),center=new T.Vector3()
  root.traverse(m=>{
    if(!m.isMesh)return
    const g=geometry(m)
    g.computeBoundingSphere()
    center.copy(g.boundingSphere.center)
    const tiny=g.boundingSphere.radius<.13&&center.y<.25
    const key=[tiny,Math.floor(center.x/square),Math.floor(center.z/square)].join()
    g.setIndex(seen(g,m.userData.solid))
    if(!groups.has(key))groups.set(key,{tiny,parts:[]})
    if(g.index.count)groups.get(key).parts.push(g)
  })
  const all=new T.Group(),trifles=[]
  for(const {tiny,parts} of groups.values())if(parts.length){
    const m=mesh(all,mergeGeometries(parts),material,0,0,0)
    parts.forEach(g=>g.dispose())
    if(tiny)trifles.push(m)
  }
  scene.add(all)
  return trifles
}
// The triangles of a piece of scenery without those nobody can see: undersides that rest on
// the ground or close off a tree, and the edges of flat patches of grass.
function seen(g,solid){
  const {array:at}=g.attributes.position,{array:way}=g.attributes.normal,list=g.index.array,keep=[]
  for(let i=0;i<list.length;i+=3){
    const [a,b,c]=[list[i],list[i+1],list[i+2]],ys=[a,b,c].map(n=>at[n*3+1])
    const high=Math.max(...ys),low=Math.min(...ys),up=way[a*3+1]
    if(up<-.99&&(solid||high<.15))continue
    if(Math.abs(up)<.01&&high-low<.006)continue
    keep.push(a,b,c)
  }
  return keep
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
