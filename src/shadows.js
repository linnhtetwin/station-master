// Shadows for a railway where most things never move. The fixed shadows are drawn once and
// kept. Each frame starts from that copy, and only trains and people are drawn on top.
const fixed=1,moving=2,lights=3

export class Shadows {
  constructor(renderer,size){
    this.renderer=renderer
    this.size=size
    this.kept=new Map()
    // Three clears the shadow map before drawing into it, which is when the copy goes in.
    const clear=renderer.clear
    renderer.clear=(...args)=>{
      clear.apply(renderer,args)
      const map=this.start?.map
      if(map&&renderer.getRenderTarget()===map)this.copy(this.start.frame,this.frame(map),this.frame(map))
    }
    // A phone can take the graphics memory back while the game is in the background.
    renderer.domElement.addEventListener('webglcontextrestored',()=>this.kept.clear())
  }
  frame(map){return this.renderer.properties.get(map).__webglFramebuffer}
  copy(from,to,after){
    const gl=this.renderer.getContext(),n=this.size
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,from)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,to)
    gl.blitFramebuffer(0,0,n,n,0,0,n,n,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER,after)
  }
  // Sort everything with a shadow into fixed and moving. The result changes when something
  // fixed is added, removed or moved.
  sort(scene){
    let sum=this.size
    const visit=(o,moves)=>{
      if(!o.visible)return
      moves||=!!o.userData.moving
      if(o.castShadow&&o.isMesh){
        o.layers.disable(moves?fixed:moving)
        o.layers.enable(moves?moving:fixed)
        if(!moves){
          const e=o.matrixWorld.elements
          for(const n of [o.id,e[0],e[2],e[5],e[12],e[13],e[14]])sum=Math.imul(sum^Math.round(n*1000),16777619)
        }
      }
      for(const child of o.children)visit(child,moves)
    }
    visit(scene,false)
    return sum
  }
  render(scene,sun,camera){
    const {renderer}=this,{shadow}=sun
    scene.matrixWorldAutoUpdate=false
    scene.updateMatrixWorld()
    const sum=this.sort(scene)
    shadow.mapSize.set(this.size,this.size)
    let kept=this.kept.get(sun)
    if(kept?.sum!==sum)kept=this.keep(scene,sun,camera,sum)
    shadow.camera.layers.set(moving)
    if(kept.frame)this.start={map:shadow.map,frame:kept.frame}
    else shadow.camera.layers.enable(fixed)
    renderer.shadowMap.needsUpdate=true
    renderer.render(scene,camera)
    this.start=null
  }
  // Draw the fixed shadows alone and put them aside.
  keep(scene,sun,camera,sum){
    const {renderer,size}=this,gl=renderer.getContext(),old=this.kept.get(sun)
    if(old?.frame){gl.deleteFramebuffer(old.frame);gl.deleteRenderbuffer(old.depth)}
    const kept={sum}
    this.kept.set(sun,kept)
    if(this.plain)return kept
    // The camera sees only the sun here, so nothing but the shadows is drawn.
    const {mask}=camera.layers
    sun.layers.enable(lights)
    camera.layers.set(lights)
    sun.shadow.camera.layers.set(fixed)
    renderer.shadowMap.needsUpdate=true
    renderer.render(scene,camera)
    camera.layers.mask=mask
    while(gl.getError());
    kept.frame=gl.createFramebuffer()
    kept.depth=gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER,kept.depth)
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,size,size)
    gl.bindRenderbuffer(gl.RENDERBUFFER,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,kept.frame)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,kept.depth)
    this.copy(this.frame(sun.shadow.map),kept.frame,null)
    // Where copying is not possible, all shadows are drawn every time.
    if(gl.getError()){
      this.plain=true
      gl.deleteFramebuffer(kept.frame)
      gl.deleteRenderbuffer(kept.depth)
      kept.frame=null
    }
    return kept
  }
}
