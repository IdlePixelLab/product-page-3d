import * as T from 'three'
import {rendererFor,resizeRenderer,cards} from '../engine/light.js'
import {surface,isStudio,connectStudio} from '../engine/surface.js'
import {gesture,point} from '../engine/pointer.js'
import {clamp,mix,score} from '../engine/score.js'
import {player,render,kit,beat} from './sound.js'
import {machine} from './unit.js'
import {patterns,basic,filmBpm,filmBars,defaultTone} from './pattern.js'

const $=s=>document.querySelector(s)
const state={bpm:108,tone:defaultTone,grid:basic(0)}
let preset=0,stage,unit,down=-1,hover=-1,cursor=0,step=-1
const buttons=[]
const announce=text=>$('#hint').textContent=text
const audio=player({read:()=>state,signal:announce})
const canvas=$('#deck'),renderer=rendererFor(canvas),studio=isStudio()
const names=['底鼓','军鼓','踩镲']
const padStatus=i=>names[Math.floor(i/8)]+' · 第 '+(i%8+1)+' 步'+(state.grid[i]?'已点亮':'已关闭')

function toggle(i) {
  state.grid[i]=!state.grid[i]
  if(state.grid[i]&&!audio.isPlaying()&&!studio)audio.tap(i>>3)
  announce(padStatus(i))
  update()
}
function update() {
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(state.grid[i])))
  const running=audio.isPlaying()
  $('#play').setAttribute('aria-pressed',String(running))
  $('.label').textContent=running?'暂停循环':'播放循环'
  $('#tempo').textContent=state.bpm
  $('#value').textContent=Math.round(100*state.tone)
  $('#bpm').value=state.bpm;$('#tone').value=Math.round(100*state.tone)
  for(const input of [$('#bpm'),$('#tone')])input.style.setProperty('--amount',100*(input.value-input.min)/(input.max-input.min)+'%')
  $('#save').disabled=!state.grid.some(Boolean)
  stage?.request()
  if (!renderer) drawScope()
}
function focus(i) {
  buttons[cursor].tabIndex=-1
  cursor=(i+24)%24;buttons[cursor].tabIndex=0
  buttons[cursor].focus({preventScroll:true})
}
function shift(e){
  const n=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8})[e.key]
  if(n){e.preventDefault();focus(cursor+n)}
}
for(let i=0;i<24;i++) {
  const b=document.createElement('button')
  b.setAttribute('aria-label',names[i>>3]+' 第 '+(i%8+1)+' 步')
  b.tabIndex=i===0?0:-1
  b.id='step-'+i
  b.onkeydown=shift
  b.onclick=()=>toggle(i)
  b.onfocus=()=>{buttons[cursor].tabIndex=-1;cursor=i;b.tabIndex=0;hover=i;stage?.request()}
  b.onblur=()=>{hover=-1;stage?.request()}
  $('#pads').append(b);buttons.push(b)
}

const scope=$('#scope'), c=scope.getContext('2d')
let lastWave=''
function drawScope() {
  const key=scope.clientWidth+'/'+scope.clientHeight+' '+step+' '+state.grid.join('')+'/'+state.tone
  if(key===lastWave) return
  lastWave=key
  const d=Math.min(devicePixelRatio,1.5)
  const w=scope.width=Math.round(scope.clientWidth*d),h=scope.height=Math.round(scope.clientHeight*d)
  if(!w||!h)return
  c.clearRect(0,0,w,h)
  const offset=matchMedia('(prefers-reduced-motion: reduce)').matches?0:(step+1)/8
  const trace=(x,k)=>{
    const q=(x*8+.125*k+offset)%8, i=Math.floor(q)
    const hit=(state.grid[i]?1:0)+(state.grid[8+i]?.52:0)+(state.grid[16+i]?.34:0)
    return Math.sin((q%1)*8+Math.sin((q%1)*2)*3+k*.26)*hit*Math.exp(-(q%1)*2.75)
  }
  c.lineWidth=d
  for(let j=0;j<12;j++) {
    c.strokeStyle=j===0?'#e2ff66ca':'rgba(151,181,255,'+(.34-j*.024)+')'
    c.beginPath()
    for(let x=0;x<=w;x+=2){
      const t=x/w,y=h*(.54+.012*j+.13*Math.sin(t*6.1+j*.12)+(.06+state.tone*.09)*trace(t,j))
      c.lineTo(x,y)
    }
    c.stroke()
  }
}

function indicator(s){
  if(step!==s){
    step=s;drawScope()
    for(let i=0;i<24;i++)buttons[i].classList.toggle('current',i%8===s)
  }
}
let loop=0
function syncSteps(){
  cancelAnimationFrame(loop)
  if(!audio.isPlaying()) return
  const s=audio.step()
  if (s!==step) {
    indicator(s)
    stage?.request()
  }
  loop=requestAnimationFrame(syncSteps)
}
function stop(){
  audio.stop();cancelAnimationFrame(loop);indicator(-1);update()
}
$('#play').onclick=()=>{
  if(audio.isPlaying()){stop();announce('已暂停 · 轻点键帽继续编排。')}
  else {
    audio.play();announce('循环中 · 可以边听边改。')
    update();syncSteps()
  }
}
$('#bpm').oninput=e=>{state.bpm=+e.target.value;update()}
$('#tone').oninput=e=>{state.tone=+e.target.value/100;audio.update();update()}
$('#reset').onclick=()=>{
  preset=0;state.grid=basic(0);state.bpm=108;state.tone=defaultTone;stop();audio.update();announce('已恢复初始节奏。')
}
$('#shuffle').onclick=()=>{
  preset=(preset+1)%patterns.length;state.grid=basic(preset)
  announce('节奏 '+(preset+1)+' / '+patterns.length+' · 轻点键帽改写。');update()
}
$('#save').onclick=()=>{
  const file=new Blob([render(kit(state.tone),state.grid,state.bpm)],{type:'audio/wav'})
  const a=document.createElement('a')
  a.download='pulse-08-'+state.bpm+'bpm.wav'
  a.href=URL.createObjectURL(file);a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  announce('已生成一小节循环 · WAV 44.1 kHz')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden && audio.isPlaying()){stop();announce('已暂停 · 回来继续演奏。')}})
window.addEventListener('pagehide',stop)
$('#controls').hidden=false;$('#save').hidden=false
update()
function live(on){
  $('#unit').classList.toggle('live',on)
  $('#stage').hidden=!on
  if(!on){syncSteps();drawScope();announce('步进编辑器 · 从上到下为底鼓、军鼓、踩镲。')}
}
if (!renderer) {
  live(false)
  new ResizeObserver(drawScope).observe(scope)
} else boot()

function boot(){
  live(true)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,10,2500)
  unit=machine()
  const key=new T.DirectionalLight(0xffeee8,2.1)
  key.position.set(-3,3,4)
  scene.add(unit.root,key,new T.HemisphereLight(0xffefff,0x7861ee,1.22))
  const kick=new T.DirectionalLight(0x9e92ff,4.5);kick.position.set(1,2,-2);scene.add(kick)
  let env
  function light(){
    env=cards(renderer,[
      {at:[-5,2.8,.5],size:[3,5],power:4.5,color:0xffeee1},
      {at:[.15,4.5,1.8],size:[3,.45],power:3,color:0xfff0ef},
      {at:[4,1,1],size:[.75,8],power:6.2,color:0x9cc1ff},
      {at:[2,-4,2],size:[4,1],power:2.8,color:0xeb74ff},
      {at:[0,1,-4],size:[5,5],power:3.5,color:0x5962ff}
    ],{ground:0x616070})
    scene.environment=env.texture
  }
  light()
  let pose,dirty=true
  const proj=new T.Vector3()
  function align(w,h){
    const rect=canvas.getBoundingClientRect()
    for(const [i,pad] of unit.pads.entries()){
      pad.getWorldPosition(proj);proj.project(camera)
      const el=buttons[i]
      el.style.setProperty('--x',rect.left+(proj.x+1)*w/2+'px')
      el.style.setProperty('--y',rect.top+(1-proj.y)*h/2+'px')
    }
  }
  function draw({width,height,aspect}){
    const small=innerWidth<=innerHeight
    const p=pose || {x:small?-.21:-.355,y:small?-.085:-.19,z:small?.082:.115,zoom:1,pan:0}
    const span=Math.max((small?153:161), (small?225:238)/aspect)/p.zoom
    unit.root.rotation.set(p.x,p.y,p.z,'YXZ')
    unit.root.position.set(p.pan||0,(small?1.5:-3)+(p.lift||0),0)
    camera.position.z=span/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))+24
    unit.pose(state,step,down,hover)
    renderer.render(scene,camera)
    if (dirty && !studio) {align(width,height);dirty=false}
    drawScope()
    return false
  }
  if(studio) {
    $('#stage').style.inset='0'
    for(const el of [$('header'),$('h1'),$('#controls')])el.hidden=true
  }
  stage=surface({
    canvas,draw,
    resize(v){
      resizeRenderer(renderer,v);camera.aspect=v.aspect;camera.updateProjectionMatrix();dirty=true
    },
    status(s){if(s==='lost'){scene.environment=null;env=undefined}live(s!=='lost');stage.request()},
    restore:light
  })
  const hit=p=>unit.hit(camera,p)?.id||''
  let held,before,seen
  gesture(canvas,{
    start(p){
      held=hit(p)
      if(!held.startsWith('pad-') && held!=='bpm' && held!=='tone')return false
      before={...state,grid:[...state.grid]}
      if(held.startsWith('pad-')){
        down=Number(held.slice(4));seen=new Set([down]);toggle(down)
      }
      stage.request()
    },
    move(p){
      if(held==='tone'||held==='bpm'){
        const d=(p.dx-p.dy)/Math.min(240,p.rect.width*.58)
        if(held==='tone') {state.tone=Math.round(clamp(before.tone+d)*100)/100;audio.update()}
        else state.bpm=Math.round(clamp(before.bpm+90*d,70,160))
        update()
      } else if(p.moved) {
        const id=hit(p)
        if(id.startsWith('pad-')){
          const n=Number(id.slice(4))
          if(!seen.has(n)){
            seen.add(n);down=n;toggle(n)
          }
        }
      }
    },
    end(){held='';down=-1;stage.request()},
    cancel(){Object.assign(state,before);down=-1;held='';audio.update();update();announce('拖动已取消，已恢复。')}
  })
  canvas.onpointermove=e=>{
    if(e.buttons || e.pointerType!=='mouse')return
    const id=hit(point(canvas,e))
    const n=id.startsWith('pad-')?Number(id.slice(4)):-1
    canvas.style.cursor=n>=0?'pointer':id==='tone'||id==='bpm'?'ew-resize':'default'
    if(n!==hover){hover=n;stage.request()}
  }
  canvas.onpointerleave=()=>{hover=-1;stage.request()}
  const take=score(8*beat(filmBpm)*filmBars,[
    {id:'turn',at:0,frame:({e,tall})=>({x:mix(-.85,-.4,e),y:mix(.29,-.21,e),z:mix(-.21,.115,e),zoom:mix(tall?1.4:1.18,1,e)})},
    {id:'play',at:2,frame:({u,e,tall})=>({x:mix(-.4,-.21,e),y:mix(-.21,.16,e),z:mix(.115,-.08,e),zoom:1+Math.sin(u*Math.PI)*(tall?.32:.45)})},
    {id:'rest',at:6,frame:({e})=>({x:mix(-.21,-.425,e),y:mix(.16,-.21,e),z:mix(-.08,.115,e),zoom:1})}
  ])
  // The upright composition follows the long axis. The middle shot sweeps the playhead.
  const upright=score(take.seconds,[
    {id:'turn',at:0,frame:({e})=>({x:mix(-.45,-.26,e),y:mix(.83,-.49,e),z:mix(.79,1.46,e),zoom:mix(1.55,1.29,e)-.18*Math.sin(e*Math.PI),lift:mix(24,0,e)})},
    {id:'play',at:2,frame:({e,u})=>({x:mix(-.26,.12,e),y:mix(-.49,.34,e),z:mix(1.46,1.71,e),zoom:1.29+1.01*Math.sin(u*Math.PI)**2,lift:25*Math.sin(u*2*Math.PI)})},
    {id:'rest',at:6,frame:({e})=>({x:mix(.12,-.3,e),y:mix(.34,-.3,e),z:mix(1.71,.08,e),zoom:mix(1.29,1,e)-.23*Math.sin(e*Math.PI)})}
  ])
  connectStudio({
    seconds:take.seconds,cuts:take.cuts,
    model(){const m=machine();m.pose(state);return {object:m.root,toMetres:.001}},
    poster(){stage.paint();return canvas},
    frame(t,view){
      state.bpm=filmBpm;indicator(Math.floor(t/beat(filmBpm))%8)
      pose=(view.tall?upright:take).at(t,view);stage.paint()
    }
  })
}
