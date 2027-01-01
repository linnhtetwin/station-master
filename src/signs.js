import {places} from './station.js'
import {title} from './signalbox.js'

const lines=['#ed484a','#2787e0','#f3a01e','#2f9e77']
// The same sign for a train in Free build, or for a station at rest.
export function yardSign(box,platform){
  const here=box?.at(platform),t=here??box?.waiting.find(t=>t.platform===platform)
  if(!t)return ['','Pine Valley',box?'No train due':'Welcome']
  const detail=!here?'Due '+box.time(t.due):{entering:'Arriving',platform:t.goods?'Goods train':t.ready?'Ready to leave':'Now boarding'}[t.phase]??'Stand clear'
  return [lines[t.id%4],title(t),detail]
}
// Colour, heading and detail for the departure sign on a platform.
export function sign(game,platform){
  if(game.shut(platform))return ['#b5382f','Closed',game.closure.reason==='ducks'?'Ducks on the line':'Track repairs']
  const here=game.at(platform),t=here??game.waiting.find(t=>t.platform===platform)
  if(!t)return ['','Pine Valley','No train due']
  const detail=t.express?'Express, stand back':here?(t.phase==='platform'?'Leaves ':'Arriving, leaves ')+game.time(t.leaves):'Due '+game.time(t.due)
  return [lines[t.to],places[t.to].name,detail]
}
