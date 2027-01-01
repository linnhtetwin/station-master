const key='pine-valley-day'
// The day to open with. Anything missing or damaged counts as day 1.
export function savedDay(){
  try{
    const day=Number(localStorage.getItem(key))
    return Number.isInteger(day)&&day>=1&&day<1000?day:1
  }catch{return 1}
}
// Returns false when the browser does not allow saving.
export function saveDay(day){
  try{localStorage.setItem(key,day);return true}catch{return false}
}
