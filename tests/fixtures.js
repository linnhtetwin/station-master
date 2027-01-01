import {cell,Network,top,rearEngine} from '../src/network.js'

// Small railways without a station, used only by the tests.
export function example(){
  const n=new Network()
  const stops=[[5,3],[15,3],[18,6],[18,8],[15,11],[5,11],[2,8],[2,6],[5,3]]
  for(let i=1;i<stops.length;i++)n.lay(cell(...stops[i-1]),cell(...stops[i]))
  n.lay(cell(8,3),cell(10,5))
  n.lay(cell(10,5),cell(10,9))
  n.lay(cell(10,9),cell(12,11))
  n.points.set(cell(8,3),cell(9,3))
  n.points.set(cell(12,11),cell(11,11))
  n.engines.set(cell(5,3),{kind:0,next:cell(6,3),cars:[2,3]})
  n.engines.set(cell(15,11),{kind:1,next:cell(14,11),cars:[0,0]})
  n.signals.set(cell(7,3),true)
  n.signals.set(cell(13,11),false)
  n.stops.add(cell(18,7))
  n.stops.add(cell(2,7))
  n.stops.add(cell(10,7))
  return n
}

// A figure of eight that passes over itself, with a tunnel and a river bridge.
export function mountain(){
  const n=new Network()
  const line=[[10,3],[11,2],[15,2],[18,5],[18,6],[17,7],[3,7],[2,8],[2,9],[5,12],[9,12],[10,11]]
  for(let i=1;i<line.length;i++)n.lay(cell(...line[i-1]),cell(...line[i]))
  n.lay(cell(10,11),cell(10,3),'overpass')
  n.lay(cell(12,2),cell(15,2),'tunnel')
  n.engines.set(cell(13,7),{kind:8,next:cell(12,7),cars:[19,18,19,34]})
  n.engines.set(cell(5,12),{kind:0,next:cell(6,12),cars:[2,3,10]})
  n.stops.add(cell(18,5))
  return n
}

// Each line is drawn in its direction of travel, as [x,z] or [x,z,level] corners.
// A switch starts on the first exit drawn from its point.
function railway(...lines){
  const net=new Network(),exits=new Map()
  for(const line of lines)for(let i=1;i<line.length;i++){
    let [x,z,y=0]=line[i-1]
    const [u,v,w=0]=line[i]
    while(x!==u||z!==v){
      const from=cell(x,z,y)
      x+=Math.sign(u-x)
      z+=Math.sign(v-z)
      y+=Math.sign(w-y)
      const to=cell(x,z,y)
      net.connect(from,to)
      exits.set(from,[...exits.get(from)??[],to])
    }
  }
  for(const id of net.points.keys())net.settle(id,exits.get(id)[0])
  return {net,exits}
}
const oval=(l,t,r,b,cut,y=0)=>[[l+cut,t,y],[r-cut,t,y],[r,t+cut,y],[r,b-cut,y],[r-cut,b,y],[l+cut,b,y],[l,b-cut,y],[l,t+cut,y],[l+cut,t,y]]
const place=({net,exits},trains)=>{
  for(const [at,kind,...cars] of trains)net.engines.set(cell(...at),{kind,next:exits.get(cell(...at))[0],cars})
}

// Two main lines run around a town with a high line across them. Trains on the inner
// line climb to the high line and come back down on every lap.
export function junction(){
  const line=railway(
    [[17,6],[16,7],[4,7],[3,6]],
    [[10,7],[7,4,top]],
    [[13,8,top],[10,11]],
    oval(1,1,19,13,2),
    oval(3,3,17,11,1),
    oval(7,0,13,14,1,top),
    [[8,1],[10,3]],
    [[8,11],[6,13]],
    [[11,3],[12,4],[14,4],[15,3]],
    [[15,13],[14,12],[10,12],[9,13]]
  )
  const {net}=line
  // The climb is the usual way at (10,7), and the main lines go straight on.
  net.points.set(cell(10,7),cell(9,6,1))
  for(const [a,b] of [[[1,5],[1,9]],[[19,5],[19,9]]])net.lay(cell(...a),cell(...b),'tunnel')
  for(const at of [[14,1],[15,7],[13,4],[12,12],[13,4,top]])net.stops.add(cell(...at))
  for(const at of [[6,1],[16,11]])net.signals.set(cell(...at),true)
  place(line,[
    [[13,1],1,2,2,3,10],[[11,13],2,7,8,9,12],
    [[8,3],8,19,18,rearEngine+8],[[13,7],10,22,rearEngine+10],
    [[5,11],0,0,1],[[13,3,top],7,16,rearEngine+7]
  ])
  return net
}

// One long line winds back and forth through the hills, under a raised express loop.
export function pass(){
  const line=railway(
    [[3,2],[17,2],[18,3],[17,4],[5,4],[4,5],[5,6],[17,6],[18,7],[17,8],[5,8],[4,9],[5,10],[17,10],[18,11],[17,12],[3,12],[2,11],[2,3],[3,2]],
    oval(10,0,13,14,1,top),
    [[16,4],[15,5,1],[14,5,2],[13,6,top]],
    [[10,10,top],[9,9,2],[8,9,1],[7,8]]
  )
  const {net}=line
  for(const [a,b] of [[[17,2],[18,3]],[[18,3],[17,4]],[[17,6],[18,7]],[[18,7],[17,8]],[[17,10],[18,11]],[[18,11],[17,12]],[[2,5],[2,9]]])
    net.lay(cell(...a),cell(...b),'tunnel')
  for(const at of [[14,2],[8,6],[15,10],[10,7,top]])net.stops.add(cell(...at))
  net.signals.set(cell(9,12),true)
  place(line,[
    [[13,8,top],8,19,18,rearEngine+8],
    [[12,2],0,2,3,10,5],[[12,6],13],[[9,8],3,0,1,0],[[14,10],4,7,8,9,12,11],[[8,12],9,20,rearEngine+9]
  ])
  return net
}
