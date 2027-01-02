// Installing the game as an app. Browsers that can do it hand over a prompt to
// show later. Others need the player to use the browser's own menu.
let prompt=null,changed=()=>{}
addEventListener('beforeinstallprompt',e=>{
  e.preventDefault()
  prompt=e
  changed()
})
addEventListener('appinstalled',()=>{
  prompt=null
  changed(true)
})
const online=['http:','https:'].includes(location.protocol)
const installed=()=>matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches||navigator.standalone===true
// iPads present themselves as Macs, but no Mac has a touch screen.
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1
const firefox=/Android.*Firefox/.test(navigator.userAgent)
// What the install button should do here: prompt, apple, menu, or nothing at all.
export const way=()=>!online||installed()?'':prompt?'prompt':apple?'apple':firefox?'menu':''
export const watch=fn=>{changed=fn}
export async function ask(){
  const p=prompt
  // A prompt can only be shown once. The browser offers another if it is declined.
  prompt=null
  await p.prompt()
  await p.userChoice
  changed()
}
// True once a newer version has been saved on this device and is waiting to be shown.
export let updated=false
let saved=null
export function keepOffline(){
  if(!import.meta.env.PROD||!online||!('serviceWorker' in navigator))return
  // A first visit has no controller yet, so this only happens when a newer copy takes over.
  navigator.serviceWorker.addEventListener('controllerchange',()=>{updated=true})
  navigator.serviceWorker.register('/sw.js').then(r=>{saved=r}).catch(e=>console.warn('Offline play is unavailable',e))
}
// Opening the game looks for a newer version by itself. Phones keep it open in
// the background for days, so coming back to it has to look as well.
export const lookForUpdate=()=>{saved?.update().catch(()=>{})}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)lookForUpdate()})
