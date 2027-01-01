// Only touch the page when something has changed.
export function put(el,html){if(el.shown!==html){el.shown=html;el.innerHTML=html}}
export function setTitle(el,s){if(el.title!==s){el.title=s;el.setAttribute('aria-label',s)}}
export function element(tag,cls,html='',root=null){
  const el=document.createElement(tag)
  el.className=cls
  el.innerHTML=html
  root?.append(el)
  return el
}
