/** Optional demand-driven surface. The caller owns the DOM, time, renderer and motion policy.
 * draw(view) returns true for another frame. paint() is synchronous for frame capture. */
export function surface({canvas, draw, resize, restore, status, pixelRatio, maxPixels=5_000_000, manual=isStudio()}) {
  let width=0, height=0, dpr=0, frame=0, last, dead=false, lost=false
  const watch = matchMedia('(prefers-reduced-motion: reduce)')
  const signals = new AbortController()
  const on = (node,type,fn) => node.addEventListener(type,fn,{signal:signals.signal})
  const view = () => ({width, height, dpr, aspect:width/height, tall:height>width, reduced:watch.matches})
  function measure() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const r = manual ? 1 : Math.min(pixelRatio?.({width:w,height:h,device:devicePixelRatio}) ?? Math.min(devicePixelRatio,2), Math.sqrt(maxPixels/(w*h)))
    if (width!==w || height!==h || dpr!==r) {
      width=w; height=h; dpr=r
      resize?.(view())
    }
    return view()
  }
  function freeze() {
    cancelAnimationFrame(frame); frame=0; last=undefined
  }
  function paint(dt=0, now=performance.now()/1000) {
    if (dead || lost) return false
    const v = measure()
    return v ? draw({...v, dt, now}) === true : false
  }
  function step(ms) {
    frame=0
    const dt = last===undefined ? 0 : Math.max(0,Math.min(.08,(ms-last)*.001))
    last=ms
    if (paint(dt,ms*.001)) request()
    else last=undefined
  }
  function request() {
    if (!manual && !dead && !lost && !document.hidden && !frame) frame=requestAnimationFrame(step)
  }
  const observer = new ResizeObserver(request)
  observer.observe(canvas)
  on(window,'resize',request)
  on(window,'pageshow',request)
  on(watch,'change',request)
  on(document,'visibilitychange',()=> document.hidden ? freeze() : request())
  on(canvas,'webglcontextlost',ev=>{
    ev.preventDefault(); lost=true; freeze(); status?.('lost')
  })
  on(canvas,'webglcontextrestored',()=>{
    lost=false; dpr=0
    restore?.()
    paint()
    status?.('restored')
    request()
  })
  request()
  return {request, paint, measure, destroy() { dead=true; freeze(); observer.disconnect(); signals.abort() }}
}

/** Studio is injected *before navigation* only in the local verification/capture page.
 * The production page has no globally exported controls or model. */
export function isStudio() { return window.__P3D_REQUEST__?.mode === 'studio' }
export function connectStudio(api) {
  const session = window.__P3D_REQUEST__
  if (session?.mode === 'studio') session.api=api
}
