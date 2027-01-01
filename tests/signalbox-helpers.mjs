import assert from 'node:assert/strict'
import {cell,Traffic} from '../src/network.js'
import {Signalbox} from '../src/signalbox.js'
import {blank,example,mountain,pass} from '../src/layouts.js'

export const open=(net,safe=true)=>{const sim=new Traffic(net,safe);return new Signalbox(sim)}
export const run=(box,seconds,each=()=>{})=>{for(let i=0;i<seconds*60;i++){box.sim.tick(1/60);each(i);assert.ok(!box.sim.crash,'crash at '+(i/60).toFixed(1))}}
export const until=(box,done,limit=90)=>{for(let i=0;i<limit*60;i++){if(done())return;box.sim.tick(1/60)}assert.fail('waited too long')}
// One loop from the east gate behind the station to the west gate.
export function loop(){
  const net=blank()
  for(const [a,b] of [[[17,7],[18,7]],[[18,7],[19,6]],[[19,6],[19,2]],[[19,2],[18,1]],[[18,1],[3,1]],[[3,1],[2,2]],[[2,2],[2,6]],[[2,6],[3,7]],[[3,7],[5,7]]])net.lay(cell(...a),cell(...b))
  return net
}
export const engine=(net,x,z,u,v,cars=[])=>net.engines.set(cell(x,z),{kind:0,next:cell(u,v),cars})


// Many trains facing either way, with the assistant at the desk.
export function shifts(seed,count){
  let left=0
  const random=n=>(seed=seed*16807%2147483647)%n
  for(let k=0;k<count;k++){
    const net=[loop,example,mountain,pass][k%4]()
    net.engines.clear()
    net.signals.clear()
    net.platforms(4-(k>>1)%4)
    const free=[...net.links.keys()].filter(id=>!net.station.gates.includes(id))
    for(let i=0;i<7;i++){
      const id=free[random(free.length)]
      if(net.engines.has(id))continue
      const list=net.neighbors(id)
      net.engines.set(id,{kind:random(15),next:list[random(list.length)],cars:Array(random(6)).fill(random(26))})
      if(net.shared()||new Traffic(net).crowded())net.engines.delete(id)
    }
    const box=open(net)
    box.auto=true
    run(box,100)
    const before=box.departed
    run(box,80)
    assert.ok(box.departed>before,'railway '+k+' seized up: '+box.sim.trains.map(t=>t.phase+(t.blocker?' behind '+t.blocker.id:'')).join(', '))
    left+=box.departed
  }
  assert.ok(left>count*5)
}
