// Phones have more room for the station when held sideways. Computers, including
// ones with a touch screen, use a mouse first, and tablets are large enough either way.
const key='pine-valley-upright'
export const upright=matchMedia('(orientation:portrait) and (pointer:coarse) and (max-width:600px)')
let asked=false
// True once per visit, and never again for someone who chose to stay upright.
export function shouldTurn(){
  if(asked||!upright.matches)return false
  asked=true
  try{return localStorage.getItem(key)!=='yes'}catch{return true}
}
export function stayUpright(){try{localStorage.setItem(key,'yes')}catch{}}
