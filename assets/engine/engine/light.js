import {
  Scene, Mesh, MeshBasicMaterial, PlaneGeometry, WebGLRenderer, Color,
  SRGBColorSpace, PMREMGenerator, ACESFilmicToneMapping
} from 'three'

/** Optional Three.js adapter. Context is requested before construction so fallback
 * can run without Three throwing on browsers where WebGL2 is disabled. */
export function rendererFor(canvas,options={}) {
  const settings={antialias:true,alpha:true,powerPreference:'high-performance',...options}
  const context=canvas.getContext('webgl2',settings)
  if (!context) return null
  const renderer=new WebGLRenderer({...settings,canvas,context})
  renderer.outputColorSpace=SRGBColorSpace
  renderer.toneMapping=options.toneMapping ?? ACESFilmicToneMapping
  return renderer
}
export function resizeRenderer(renderer, {width,height,dpr}) {
  renderer.setDrawingBufferSize(width,height,dpr)
}

/** Rectangular reflection cards in a private lighting scene. Units are arbitrary.
 * Pass your own arrangement, HDR, shader or a totally different lighting system. */
export function cards(renderer,panels,{ground=0x202020,blur=.025}={}) {
  const studio=new Scene(), pmrem=new PMREMGenerator(renderer)
  studio.background=new Color(ground)
  for (const {at,size,color=0xffffff,power=1,roll=0} of panels) {
    const panel=new Mesh(new PlaneGeometry(...size),new MeshBasicMaterial({color:new Color(color).multiplyScalar(power)}))
    panel.position.fromArray(at)
    panel.lookAt(0,0,0); panel.rotateZ(roll)
    studio.add(panel)
  }
  const target=pmrem.fromScene(studio,blur,.05,100)
  disposeTree(studio); pmrem.dispose()
  return target
}

/** Only for resources owned by this tree. Free render targets, image bitmaps,
 * audio, controls, PMREM targets and external/shared resources with their owner. */
export function disposeTree(root) {
  const owned=new Set()
  root.traverse(node=>{
    if (node.geometry) owned.add(node.geometry)
    if (node.isInstancedMesh) owned.add(node)
    for(const m of [].concat(node.material || [])) {
      owned.add(m)
      for(const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture) owned.add(v)
    }
  })
  owned.forEach(o=>o.dispose())
}
