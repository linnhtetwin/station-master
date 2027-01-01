import {cell,Network,top,rearEngine} from './network.js'

// Every layout has the one station, with its gates at (5,7) in the west and (17,7) in
// the east. Trains that leave by one gate come back around to the other.
const home=[11,5]
export function blank(){
  const net=new Network()
  net.settleStation(...home)
  return net
}
function railway(...lines){
  const net=blank(),exits=new Map()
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
      // Trains go the way the line was drawn, and a switch starts on its first exit.
      if(!exits.has(from))exits.set(from,to)
    }
  }
  for(const id of net.points.keys())if(exits.has(id))net.settle(id,exits.get(id))
  return {net,exits}
}
// Trains out on the line follow it. Those at a platform face east.
const place=({net,exits},trains)=>{
  for(const [at,kind,...cars] of trains){
    const id=cell(...at)
    net.engines.set(id,{kind,next:net.station.nodes.has(id)?id+1:exits.get(id),cars})
  }
}
const behind=[[17,7],[18,7],[19,6],[19,2],[18,1],[3,1],[2,2],[2,6],[3,7],[5,7]]
const front=[[17,7],[18,8],[18,11],[16,13],[6,13],[4,11],[4,8],[5,7]]

// One loop behind the station and one in front.
export function example(){
  const line=railway(behind,front)
  place(line,[[[12,6],0,0,0],[[13,8],1,2,3],[[10,1],7,20,21]])
  line.net.signals.set(cell(12,13),true)
  return line.net
}
// The front line climbs over the other one on its way back, and a hill hides the rear line.
export function mountain(){
  const line=railway(
    [[17,7],[18,7],[19,6],[19,2],[18,1],[1,1],[0,2],[0,8],[1,9],[3,9],[5,7]],
    [[17,7],[18,8],[18,11],[16,13],[3,13],[2,12]],
    [[2,6],[3,5],[5,7]]
  )
  const {net}=line
  net.lay(cell(2,12),cell(2,6),'overpass')
  net.lay(cell(9,1),cell(15,1),'tunnel')
  place(line,[[[12,5],8,19,18,rearEngine+8],[[13,9],0,2,3,10],[[11,13],13]])
  return net
}
// Two lines in front, one behind, and an express loop overhead that never stops.
export function junction(){
  const line=railway(
    behind,
    [[17,7],[18,8],[18,9],[16,11],[6,11],[4,9],[4,8],[5,7]],
    [[18,8],[19,9],[19,12],[18,13],[4,13],[3,12],[3,9],[4,8]],
    [[2,0,top],[18,0,top],[20,2,top],[20,12,top],[18,14,top],[2,14,top],[0,12,top],[0,2,top],[2,0,top]]
  )
  place(line,[
    [[12,5],1,2,2,3],[[13,6],8,19,18,rearEngine+8],[[13,8],10,22,rearEngine+10],
    [[10,1],0,0,1],[[10,13],2,7,8,9],[[10,0,top],7,16,rearEngine+7]
  ])
  return line.net
}
// One long line that winds through the hills before it comes home.
export function pass(){
  const line=railway(
    [[17,7],[18,8],[18,10],[17,11],[3,11],[2,12],[3,13],[18,13],[20,11],[20,2],[19,1],[2,1],[1,2],[1,6],[2,7],[5,7]]
  )
  const {net}=line
  for(const [a,b] of [[[9,11],[14,11]],[[9,13],[14,13]],[[20,4],[20,8]],[[9,1],[15,1]]])net.lay(cell(...a),cell(...b),'tunnel')
  place(line,[
    [[13,5],8,19,18,rearEngine+8],[[13,6],0,2,3,10],[[12,8],13],
    [[10,1],3,0,1,0],[[6,11],4,7,8,9],[[14,13],9,20,rearEngine+9]
  ])
  return net
}
