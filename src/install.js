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
export function keepOffline(){
  if(import.meta.env.PROD&&online&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(e=>console.warn('Offline play is unavailable',e))
}
