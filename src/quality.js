// How much detail to draw. Every device starts with all of it. One that cannot keep up
// moves to lighter graphics by itself, and starts that way next time.
export const levels=[
  {name:'full',ratio:1.75,shadows:2048,gap:0,slow:36},
  {name:'light',ratio:1.25,shadows:1024,gap:30,slow:46},
  {name:'lightest',ratio:1,shadows:1024,gap:30,slow:Infinity,plain:true}
]
const key='pine-valley-graphics',week=7*24*3600*1000,settle=2000,period=4000

export class Quality {
  constructor(store=globalThis.localStorage,now=Date.now()){
    this.store=store
    this.level=0
    this.gaps=[]
    this.time=0
    // Full detail gets another chance after a week, in case the phone was only busy.
    try{
      const {level,at}=JSON.parse(store.getItem(key))
      if(levels[level]&&now-at<week&&now>=at)this.level=level
    }catch{}
  }
  get now(){return levels[this.level]}
  // Light graphics hold a steady 30 frames a second, which looks smoother than an uneven rate.
  due(gap){return gap>=this.now.gap}
  // Given the time since the last frame in milliseconds. Returns true when the detail drops.
  watch(gap,playing){
    // Opening, pausing and switching views are not a fair test, so start again after those.
    if(!playing||gap>2500){this.time=0;this.gaps=[];return false}
    this.time+=gap
    if(this.time<settle)return false
    this.gaps.push(gap)
    if(this.time<settle+period||this.gaps.length<12)return false
    const middle=this.gaps.sort((a,b)=>a-b)[this.gaps.length>>1]
    this.time=settle
    this.gaps=[]
    if(middle<=this.now.slow)return false
    this.level++
    this.time=0
    try{this.store.setItem(key,JSON.stringify({level:this.level,at:Date.now()}))}catch{}
    return true
  }
}
