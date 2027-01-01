import {places} from './station.js'

const lines=['#ed484a','#2787e0','#f3a01e','#2f9e77']
// Colour, heading and detail for the departure sign on a platform.
export function sign(game,platform){
  if(game.shut(platform))return ['#b5382f','Closed',game.closure.reason==='ducks'?'Ducks on the line':'Track repairs']
  const here=game.at(platform),t=here??game.waiting.find(t=>t.platform===platform)
  if(!t)return ['','Pine Valley','No train due']
  const detail=t.express?'Express, stand back':here?(t.phase==='platform'?'Leaves ':'Arriving, leaves ')+game.time(t.leaves):'Due '+game.time(t.due)
  return [lines[t.to],places[t.to].name,detail]
}
