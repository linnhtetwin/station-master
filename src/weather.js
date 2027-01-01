// What the sky is doing. This only changes how the station looks and sounds.
const key='pine-valley-sky'
export const skies={auto:'Changes each day',clear:'Sunny',evening:'Evening',rain:'Rain',storm:'Rainy evening'}
// Areas kept dry by a canopy: west, east, back and front edges.
export const roofs=[[-5.75,-1.5,-7.1,-4.95],[1.5,3.72,-7.1,-4.95],[-6.05,-4.05,-.02,2.02],[-6.05,-4.05,6.58,8.62]]
export const covered=(x,z)=>roofs.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)
export const evening=day=>day%2===0
const rainy=day=>day%4===3||day%4===0
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
// dark and rain both run from 0 to 1. Dusk falls during an evening shift, and
// rain comes over in showers.
export function atmosphere(game,choice='auto'){
  if(choice!=='auto')return {dark:['evening','storm'].includes(choice)?.9:0,rain:['rain','storm'].includes(choice)?1:0}
  const span=game.goal*12,t=game.elapsed
  return {
    dark:evening(game.day)?.22+.73*smooth(0,span*.75,t):0,
    rain:rainy(game.day)?smooth(4,14,t)*(.3+.7*smooth(-.5,.3,Math.cos((t-20)/22))):0
  }
}
export function savedSky(){
  try{
    const name=localStorage.getItem(key)
    return Object.hasOwn(skies,name)?name:'auto'
  }catch{return 'auto'}
}
export function saveSky(name){try{localStorage.setItem(key,name)}catch{}}
