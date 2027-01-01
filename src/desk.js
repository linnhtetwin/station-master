import {icon} from './icons.js'
import {put,setTitle,element} from './dom.js'
import {gateway,rows,gateRow} from './network.js'
import {platformEnd} from './station.js'
import {title} from './signalbox.js'

const ends=[{name:'West',key:'A'},{name:'East',key:'D'}]
const sendKeys=['Z','X','C','V']
// The diagram counts in track points from the middle of the station.
const dx=x=>260+x*34
// The stationmaster's desk in Free build. It works the same way as the one in Pine Valley.
export class Desk {
  constructor(root,posts,actions){
    Object.assign(this,{root,posts,act:actions,plates:[],flags:[],count:0})
  }
  // Set out the desk for a station with this many platforms.
  build(count){
    const {root,posts,act:actions}=this,list=rows.slice(0,count)
    this.count=count
    for(const el of [...this.plates,...this.flags])el.remove()
    this.dy=z=>63+(z-list.at(-1)/2)*20.9
    root.style.setProperty('--count',count)
    root.innerHTML='<div class="card"><h2><i>1</i>Announce<button class="auto"></button></h2><div class="services"></div></div>'+
      '<div class="card"><h2><i>2</i>Signal in</h2><div class="frame"><button></button>'+
      '<svg class="diagram" viewBox="0 0 520 126" preserveAspectRatio="none" role="img" aria-label="Track diagram"></svg><button></button></div></div>'+
      '<div class="card"><h2><i>3</i>Send off</h2><div class="bays"></div></div>'
    const find=s=>root.querySelector(s)
    this.auto=find('.auto')
    this.auto.innerHTML=icon('loco')+'Auto'
    this.auto.onclick=()=>actions.auto()
    this.rows=Array.from({length:4},()=>{
      const el=element('div','service','<time></time><div class="to"></div><div class="choices"></div>',find('.services'))
      const item={el,time:el.children[0],to:el.children[1]}
      item.choices=list.map((_,p)=>{
        const b=element('button','choice',p+1,el.children[2])
        b.onclick=()=>item.train&&actions.announce(item.train,p)
        return b
      })
      return item
    })
    this.levers=[...root.querySelectorAll('.frame button')].map((b,side)=>{
      b.innerHTML='<b>'+ends[side].name+'</b><span class="lamp"><i></i><i></i></span><small></small>'
      b.onclick=()=>actions.admit(side)
      return b
    })
    this.bays=list.map((_,p)=>{
      const el=element('div','bay','<b class="plate">'+(p+1)+'</b><div class="to"></div><div class="meter"><i></i></div><button class="send"></button>',find('.bays'))
      const button=el.querySelector('.send')
      button.innerHTML=icon('whistle')+'<span>Send</span>'
      button.onclick=()=>actions.send(p)
      return {el,button,to:el.querySelector('.to'),meter:el.querySelector('.meter i')}
    })
    const slab=(row,tall=13)=>'<rect x="'+dx(-2.8)+'" y="'+(this.dy(row)-tall/2)+'" width="'+(dx(2.8)-dx(-2.8))+'" height="'+tall+'" rx="3"/>'
    this.diagram=find('.diagram')
    this.diagram.innerHTML='<path class="rails" d="'+[0,1].map(s=>list.map((_,p)=>this.route(s,p)).join('')).join('')+'"/><path class="rails"/>'+
      '<g class="slabs">'+slab(-.67)+(count>2?slab(2,29):count>1?slab(1.67):'')+(count>3?slab(4.67):'')+'</g><g class="digits">'+list.map((_,p)=>'<text x="260" y="'+(this.dy([-.67,1.67,2.33,4.67][p])+4.5)+'">'+(p+1)+'</text>').join('')+'</g><g></g>'
    this.plates=list.map((_,p)=>element('div','marker plate',p+1,posts))
    this.flags=list.map((_,p)=>{
      const b=element('button','marker whistle',icon('whistle'),posts)
      setTitle(b,'Send the train from platform '+(p+1))
      b.onclick=()=>actions.send(p)
      return b
    })
  }
  line(points){return 'M'+points.map(([x,z])=>dx(x).toFixed(1)+' '+this.dy(z).toFixed(1)).join('L')}
  // The same sweep as the real points, from the gate at one side to a platform.
  route(side,p,reach=0){
    const s=side?1:-1,at=(x,z)=>dx(x*s).toFixed(1)+' '+this.dy(z).toFixed(1),from=gateRow(this.count),to=rows[p]
    return 'M'+at(gateway,from)+'C'+[at(4.86,from),at(4.14,to),at(3,to)].join()+'L'+at(reach*s,to)
  }
  // Number plates stay on the map while building. The rest needs running trains.
  draw(follow,box,site,world,faces,toWorld,spots){
    if(site&&site.count!==this.count)this.build(site.count)
    for(const [p,el] of this.plates.entries()){
      el.style.display=site&&!world.ride?'':'none'
      if(site){const [x,y,z]=toWorld(-platformEnd+.5,.3,[-5.5,.35,1.65,6.95][p]);world.place(el,x,z,y)}
    }
    for(const [p,el] of this.flags.entries()){
      const t=box&&!box.refuseExit(p)&&box.at(p)
      el.style.display=t?'':'none'
      if(t){const at=spots(t);world.place(el,at.x,at.z,1.3,-24)}
    }
    if(box&&follow)this.show(box,faces)
  }
  show(box,faces){
    const queue=box.waiting,tip=box.advice()
    const label=(t,text)=>'<img alt="" src="'+faces[t.kind]+'"><div><b>'+title(t)+'</b><small>'+text+'</small></div>'
    this.auto.classList.toggle('selected',box.auto)
    this.auto.setAttribute('aria-pressed',box.auto)
    setTitle(this.auto,box.auto?'Work the desk yourself':'Let an assistant work the desk')
    this.rows.forEach((item,i)=>{
      const t=item.train=queue[i]
      item.el.className='service'+(t?' d'+t.id%4:' empty')+(t&&tip?.train===t?' next':'')
      if(!t)return
      put(item.time,box.time(t.due))
      put(item.to,label(t,t.phase==='held'?'At the signal':'From the '+ends[t.side].name.toLowerCase()))
      item.choices.forEach((b,p)=>{
        b.classList.toggle('chosen',t.platform===p)
        b.setAttribute('aria-pressed',t.platform===p)
        b.classList.toggle('taken',!!box.at(p))
        setTitle(b,'Platform '+(p+1)+' for the '+title(t)+(box.at(p)?' (occupied now)':''))
      })
    })
    this.levers.forEach((b,side)=>{
      const t=box.next(side),green=box.green(side),problem=box.refuseEntry(side)
      b.className='lever '+(green?'go':!problem?'can':t?'held':'')
      put(b.lastChild,green?'Clear':!t?'No train':t.platform===undefined?'Platform?':!problem?'Let in to '+(t.platform+1):box.at(t.platform)?(t.platform+1)+' is full':'Points busy')
      setTitle(b,ends[side].name+' signal ('+ends[side].key+')'+(problem&&!green?' • '+problem:''))
    })
    this.bays.forEach((item,p)=>{
      const t=box.at(p),due=!t&&queue.find(t=>t.platform===p),problem=box.refuseExit(p),ready=!problem
      const done=t?.phase==='platform'?box.progress(t):t?.phase==='leaving'?1:0
      item.el.className='bay'+(t?' d'+t.id%4:'')+(ready?' ready':'')
      const text=!t?(due?'Next: '+title(due)+' '+box.time(due.due):'Platform free'):
        t.phase==='entering'?'Arriving':t.phase==='leaving'?'Departing':t.phase!=='platform'?'Passing':
        done<1?(t.count?'Boarding '+t.people.filter(p=>p.state==='in').length+' of '+t.count:t.goods?'Loading goods':'Getting ready'):
        ready?'Ready to leave':problem.startsWith('Lay')?'No track out':problem.startsWith('Let')?'Train waiting outside':'Points busy'
      put(item.to,t?label(t,text):'<div><small>'+text+'</small></div>')
      item.meter.style.width=done*100+'%'
      item.button.disabled=!ready
      setTitle(item.button,'Send the train from platform '+(p+1)+' ('+sendKeys[p]+')'+(t&&problem?' • '+problem:''))
    })
    this.paint(box)
  }
  paint(box){
    const {site,net,sim}=box
    const row=gateRow(this.count)
    const stubs=site.ends.map(({gate,doors},i)=>net.exit(gate,doors[0])===doors[0]?'':this.line([[i?gateway:-gateway,row],[i?8:-8,row]])).join('')
    const rails=this.diagram.children[1]
    if(rails.shown!==stubs)rails.setAttribute('d',rails.shown=stubs)
    let routes='',blocks=''
    for(const t of sim.trains){
      if(t.phase==='leaving'||t.phase==='entering'&&t.route)routes+='<path class="route" d="'+this.route(t.side,t.platform,t.phase==='entering'?-2.8*(t.side?1:-1):0)+'"/>'
      const points=box.outline(t).filter(([x,z])=>Math.abs(x)<=7.4&&z>-.6&&z<rows[this.count-1]+.6)
      if(!points.length||t.phase==='line'&&!box.touches(t))continue
      const [x,z]=points.at(-1)
      // A train of one vehicle is drawn as a dot.
      blocks+='<path class="block d'+t.id%4+'" d="'+this.line([...points,[x+.01,z]])+'"/>'
    }
    put(this.diagram.lastChild,routes+blocks)
  }
}
// What the hint line says while the trains are running.
export function hint(box){
  const a=box.auto?null:box.advice()
  return !a?'':a.act==='announce'?'Choose a platform for the '+title(a.train):
    a.act==='admit'?'Tap the '+ends[a.side].name.toLowerCase()+' signal to let the train in':'Platform '+(a.platform+1)+' is ready. Tap Send to blow the whistle'
}
export {sendKeys}
