import * as T from 'three'
import {cards,rendererFor,resizeRenderer} from '../engine/light.js'
import {isStudio,connectStudio,surface} from '../engine/surface.js'
import {gesture} from '../engine/pointer.js'
import {clamp,mix,damp,transport} from '../engine/score.js'
import {optics} from './optics.js'
import {garden} from './garden.js'
import {take} from './shots.js'

const $=s=>document.querySelector(s)
const canvas=$('#optic'),paper=$('#paper'),dial=$('#aperture')
const renderer=rendererFor(canvas)
const stops=[1.4,2,2.8,4,5.6,8,11,16]
const fNumber=p=>{
  const n=clamp(p,0,700)/100,i=Math.min(6,Math.floor(n))
  return Math.exp(mix(Math.log(stops[i]),Math.log(stops[i+1]),n-i))
}
if (renderer) start()
else $('#story').textContent='十一枚叶片组成可变光圈，控制清晰范围。'

function start() {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,5,1600)
  const lens=optics(),look=garden($('#field'))
  const clock=transport(take.seconds)
  const key=new T.DirectionalLight(0xfff2da,2.4)
  key.position.set(-3,5,4)
  scene.add(lens.root,key,new T.HemisphereLight(0xfff6ef,0x685644,1.35))
  let env
  function relight() {
    // A context loss already freed the old GPU objects. Do not delete them in the new context.
    env=cards(renderer,[
      {at:[-5,2,.4],size:[1.6,9],roll:-.54,power:6.4,color:0xfff6ed},
      {at:[4,2,1],size:[2.3,9],power:5.6,color:0xfff6ea},
      {at:[1,4,-3],size:[6,2],power:4.5},
      {at:[2,-3,4],size:[2,1],power:1.45,color:0xf3e7c3},
      {at:[-5,-2,-1],size:[1.4,7],power:3.5},
      {at:[-.25,5,4],size:[4,.65],power:3.25,roll:.1},
      {at:[1.8,-3,1.9],size:[5,2],power:.45}
    ],{ground:0x555552})
    scene.environment=env.texture
  }
  relight()
  let state={mode:0,p:200,focus:0}, split=0,tiltX=0,tiltY=0,aimX=0,aimY=0,manualPose
  const nav=[...document.querySelectorAll('[data-mode]')]
  const label=$('#film span')
  function present(on) {
    $('.stage').hidden=!on;$('#still').hidden=on
    for(const sel of ['.actions','nav','.scale'])$(sel).hidden=!on
    if (!on) {paper.dataset.mode=0;$('#focus').hidden=true}
    else update()
  }
  function update() {
    const {mode,p,focus}=state
    const val=Number(fNumber(p).toFixed(1)),text='ƒ/'+val
    if ($('#number').textContent!==text)$('#number').textContent=text
    dial.value=Math.round(p)
    dial.setAttribute('aria-valuetext','光圈 '+val)
    const {playing,holding}=clock.state()
    label.textContent=playing?'暂停短片':holding?'继续短片':'观看短片'
    $('#reset').hidden=!(holding||playing||mode||p!==200)
    if (paper.dataset.mode!==String(mode)) {
      paper.dataset.mode=mode
      for (const [i,b] of nav.entries()) b.setAttribute('aria-pressed',String(mode===i))
      $('#title').textContent=['焦点之外，亦是风景。','让光，穿过十一枚叶片。','远近之间，留一朵花。'][mode]
      $('#story').textContent=['转动光圈环，观察十一枚叶片的开合。','拖动下方刻度，观察中间的光孔。','改变光圈，再轻点花朵切换焦点。'][mode]
      $('#focus').hidden=mode!==2
    }
    $('#focus').textContent=focus?'对焦近处':'对焦远处'
  }
  present(true)
  const holder=$('.stage')
  const shadow=$('.shadow')
  const studio=isStudio()
  if(studio) {
    holder.style.inset='0'
    for(const el of [$('.intro'),$('header'),$('footer')])el.hidden=true
  }
  const stage=surface({
    canvas,
    resize(v){
      resizeRenderer(renderer,v)
      camera.aspect=v.aspect;camera.updateProjectionMatrix()
    },
    restore:relight,
    status(v){if(v==='lost'){scene.environment=null;env=undefined}present(v!=='lost');stage.request()},
    draw({dt,reduced,tall,aspect}){
      const pos=clock.tick(dt)
      if (!studio && pos.playing) {
        manualPose=take.at(pos.time,{tall,aspect})
        state.p=manualPose.p;split=manualPose.split
        update()
      } else if (!studio && !pos.holding && manualPose) {
        manualPose=undefined;state.p=200;state.mode=0;update()
      }
      if(state.mode===2) {look(fNumber(state.p),state.focus);return false}
      const to=state.mode===1?1:0
      if (!manualPose){
        const step=(a,b)=>reduced || Math.abs(a-b)<.001 ? b : damp(a,b,7.8,dt)
        split=step(split,to)
        tiltX=step(tiltX,reduced?0:aimX)
        tiltY=step(tiltY,reduced?0:aimY)
      }
      const p=manualPose||{p:state.p,split,x:mix(-.27,-.26,split)+tiltX,y:mix(-.42,-1.04,split)+tiltY,z:mix(.045,.12,split),zoom:1}
      lens.pose(fNumber(p.p),p.split)
      lens.root.rotation.set(p.x,p.y,p.z,'YXZ')
      lens.root.position.set(4*(1-p.split),-3*(1-p.split),0)
      const upright=tall && (studio || aspect<.95)
      camera.rotation.z=upright?-1.52*p.split:0
      const span=Math.max(mix(100,upright?195:114,p.split),mix(109,upright?168:212,p.split)/aspect)/p.zoom
      camera.position.z=span/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)))+mix(24,26,p.split)
      shadow.style.opacity=String(mix(.91,.32,p.split))
      renderer.render(scene,camera)
      return pos.playing || (!manualPose && (split!==to || (!reduced && (tiltX!==aimX || tiltY!==aimY))))
    }
  })
  function interact() {
    if(clock.state().playing) clock.take()
    manualPose=undefined
  }
  function apply(p) {
    interact()
    state.p=clamp(p,0,700);update();stage.request()
  }
  function mode(i){
    interact();state.mode=i
    if(i===2)look(fNumber(state.p),state.focus)
    update();stage.request()
  }
  nav.forEach((b,i)=>b.onclick=()=>mode(i))
  $('#reset').onclick=()=>{
    clock.pause();clock.release();clock.seek(0)
    state={mode:0,p:200,focus:0};manualPose=undefined
    update();stage.request()
  }
  $('#film').onclick=()=>{
    if(clock.state().playing)clock.take()
    else {
      if(clock.state().holding)clock.release()
      else {clock.seek(0);clock.play()}
      state.mode=0
    }
    update();stage.request()
  }
  function focus(f){state.focus=f;update();stage.request()}
  $('#field').onclick=e=>{
    const x=e.clientX/innerWidth
    focus(x<(innerWidth<innerHeight?.38:.49)?1:0)
  }
  $('#focus').onclick=()=>focus(1-state.focus)
  dial.oninput=()=>apply(+dial.value)
  dial.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowUp'||e.key==='ArrowLeft'||e.key==='ArrowDown'){
      e.preventDefault()
      const forward=['ArrowRight','ArrowUp'].includes(e.key)
      apply((forward?Math.floor(state.p/100)+1:Math.ceil(state.p/100)-1)*100)
    }
  }
  let origin=0
  gesture(canvas,{
    start(){origin=state.p},
    move({dx,rect,moved}){if(moved)apply(origin+dx*1150/rect.width)},
    cancel(){apply(origin)}
  })
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse' || e.buttons || clock.state().playing) return
    const b=canvas.getBoundingClientRect()
    aimX=.28*((e.clientY-b.top)/b.height-.5);aimY=.44*((e.clientX-b.left)/b.width-.5)
    stage.request()
  })
  canvas.addEventListener('pointerleave',()=>{aimX=aimY=0;stage.request()})
  connectStudio({
    seconds:take.seconds,cuts:take.cuts,
    frame(t,view){manualPose=take.at(t,view);stage.paint()},
    poster(){manualPose={x:-.27,y:-.42,z:.045,split:0,p:200,zoom:1};stage.paint();return canvas},
    model(){return {object:optics().root,toMetres:.001}}
  })
}
