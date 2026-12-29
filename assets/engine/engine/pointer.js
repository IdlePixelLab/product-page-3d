/** Local CSS pixels and normalized device coordinates use the visible canvas, never the screen. */
export function point(element, event) {
  const rect = element.getBoundingClientRect()
  const x = event.clientX - rect.left, y = event.clientY - rect.top
  return {x,y,nx:2*x/rect.width-1,ny:1-2*y/rect.height,rect}
}

/** One owner. Return false from start to decline. Use touch-action in the piece's CSS.
 * Cancellation, losing capture, window blur, and unmount each roll back once. */
export function gesture(element, {start,move,end,cancel,threshold=5}) {
  const ctl = new AbortController()
  let active
  const on=(node,type,fn)=>node.addEventListener(type,fn,{signal:ctl.signal})
  function sample(e) {
    const p=point(element,e)
    const dx=p.x-active.first.x, dy=p.y-active.first.y
    active.moved ||= Math.hypot(dx,dy) >= threshold
    return {...p, dx,dy,first:active.first, moved:active.moved, event:e}
  }
  function finish(e,abort) {
    if (!active || (e?.pointerId != null && active.id !== e.pointerId)) return
    const {id,prev}=active
    const p = e && !abort ? sample(e) : prev
    active=undefined
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id)
    if (abort) cancel?.(p)
    else end?.(p)
  }
  on(element,'pointerdown',e=>{
    if (active || !e.isPrimary || e.button!==0) return
    const p=point(element,e)
    active={id:e.pointerId,first:p,moved:false}
    active.prev=sample(e)
    if (start?.(active.prev)===false) { active=undefined; return }
    try { element.setPointerCapture(e.pointerId) } catch { finish(null,true) }
  })
  on(element,'pointermove',e=>{
    if (active?.id!==e.pointerId) return
    active.prev=sample(e)
    move?.(active.prev)
  })
  on(element,'pointerup',e=>finish(e,false))
  for (const type of ['pointercancel','lostpointercapture']) on(element,type,e=>finish(e,true))
  on(window,'blur',()=>finish(null,true))
  return () => { finish(null,true); ctl.abort() }
}
