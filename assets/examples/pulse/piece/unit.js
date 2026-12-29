import * as T from 'three'
import {assembly,box,place,turned} from '../engine/form.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const X=i=>(i-3.5)*24, Y=r=>8-24*r
const basic=color=>new T.MeshBasicMaterial({color,toneMapped:false})
const coat=(color,roughness=.37,metalness=.22)=>new T.MeshStandardMaterial({color,metalness,roughness})
const tau=Math.PI*2
function face() {
  const canvas=document.createElement('canvas')
  const w=canvas.width=2048,h=canvas.height=1280
  const c=canvas.getContext('2d')
  c.scale(w/208,h/130);c.translate(104,65)
  const ink='#1c1726',ivory='#ffebc8'
  function print(text,x,y,size,align='left',color=ink,font='900'){
    c.font=font+' '+size+'px Arial, sans-serif';c.textAlign=align
    c.fillStyle=color;c.fillText(text,x,y)
  }
  c.lineWidth=.38;c.strokeStyle=ink
  function line(x,y,x2,y2){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()}
  print('PULSE',-94,-41.7,11,'left',ivory,'italic 1000')
  print('08',-55,-46.75,4.35,'left',ivory)
  print('POCKET   RHYTHM    SYSTEM',-93,-34.4,2.35)
  print('P – 08    /    WAVE OUT',-93,-29.8,2.4)
  print('BPM',-24,-27,2.25,'center')
  for(const [x,lbl] of [[9,'TEMPO'],[39,'TONE']]){
    for(let i=0;i<=20;i++){
      const a=(i/20-.5)*4.56
      const r=i%5===0?13.5:12.7
      line(x+11.8*Math.sin(a),-41.5-11.8*Math.cos(a),x+r*Math.sin(a),-41.5-r*Math.cos(a))
    }
    print(lbl,x,-26,2.35,'center')
  }
  for(let i=0;i<8;i++) {
    print('0'+(i+1),X(i)+3,-19,2.75,'left')
    print(['K','S','H'][i]||'',97,-Y(i)+4,2.8,'center',ivory)
  }
  line(-93,-23.5,93,-23.5)
  for(let i=0;i<14;i++)line(-91+i*1.8,55,-89+i*1.8,58)
  print('PROGRAMMABLE     /     8 STEP    ×    3 TRACK',-58,58,2.45)
  print('KICK      SNARE      HAT',91,58,2.65,'right',ivory)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
}
function counter(){
  const c=document.createElement('canvas')
  c.width=480;c.height=224
  const ctx=c.getContext('2d')
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
  function draw(value) {
    ctx.fillStyle='#131222';ctx.fillRect(0,0,480,224)
    const str=String(value).padStart(3,' ')
    for(let i=0;i<3;i++){
      ctx.save();ctx.translate(38+i*145,21)
      for (const [id,x,y,len,h] of [['a',12,0,83,14],['b',99,10,14,72],['c',99,98,14,72],['d',12,164,83,14],['e',-6,98,14,72],['f',-6,10,14,72],['g',12,82,83,14]]) {
        const on=str[i]!==' ' && digits[+str[i]]?.includes(id)
        ctx.fillStyle=on?'#d4ff66':'#29283a'
        ctx.shadowColor='#c4ff51';ctx.shadowBlur=on?12:0
        ctx.fillRect(x,y,len,h)
      }
      ctx.restore()
    }
    map.needsUpdate=true
  }
  draw(108)
  return {material:new T.MeshBasicMaterial({map,toneMapped:false}),draw}
}
function stud(outer,inner,height,n=56){
  return turned([[0,0],[outer-.45,0],[outer,.4],[outer,height-.6],[inner,height],[0,height]],n)
}

export function machine() {
  const rig=assembly('PULSE 08'),body=rig.joint('shell'),pads=[],wells=[],knobs=[],lights=[]
  const ceramic=coat(0xff3d13,.35,.23),seam=coat(0x271d29,.58,.1),rubber=coat(0x171521,.57,.16)
  const silver=coat(0xbac3ce,.26,.82),dark=coat(0x141323,.42,.24)
  const white=basic(0xf5ffd0)
  const rear=place(body,box(207.4,129.4,12.4,5.8,5),seam,0,0,-5.4)
  rear.name='rubber base'
  place(body,box(208,130,11,5.45,5),ceramic,0,0,5.72)
  place(body,new T.PlaneGeometry(208,130),face(),0,0,11.26)
  const feet=rig.joint('feet')
  for(const x of [-92,92])for(const y of [-54,54]){
    const foot=place(feet,stud(6.4,6,2.1),rubber,x,y,-11.53)
    foot.rotation.y=Math.PI
  }
  for(const x of [-97.5,97.5])for(const y of [-58.5,58.5]){
    place(body,stud(1.65,1.18,.62),silver,x,y,11.18)
    place(body,box(1.73,.38,.11,.05,1),seam,x,y,11.79).rotation.z=.5*x
  }
  const grilles=[]
  for(let r=0;r<5;r++)for(let i=0;i<9;i++){
    grilles.push(new T.CircleGeometry(1.05,12).translate(60+i*3.86+(r%2)*1.75,34+r*3.8,11.35))
  }
  place(body,mergeGeometries(grilles),rubber)
  const lcd=counter()
  place(body,box(36.5,20.5,2,1),rubber,-24,41.5,11.8)
  place(body,new T.PlaneGeometry(32.5,16.5),lcd.material,-24,41.5,12.84)
  for(const x of [9,39]){
    const knob=rig.joint(x===9?'bpm':'tone',body,[x,41.5,11.34])
    place(knob,stud(11.3,10.65,1),dark)
    place(knob,stud(9.77,9.15,9,96),rubber,0,0,.86)
    const grooves=[]
    for(let i=0;i<64;i++) {
      const a=tau*i/64
      grooves.push(new T.BoxGeometry(.53,.64,7.4).translate(9.65,0,5.32).rotateZ(a))
    }
    place(knob,mergeGeometries(grooves),seam)
    place(knob,stud(8.95,8.37,.8),dark,0,0,9.73)
    place(knob,box(1.05,6.2,.22,.1,1),white,0,5.08,10.52)
    knobs.push(knob)
  }
  const base=box(21.8,20.8,3,1.5,3)
  const key=box(19.4,18.4,7.35,2.47,4)
  const padMat=coat(0x2a283b,.42,.23)
  const onMat=coat(0x9bc900,.37,.09)
  onMat.emissive.setHex(0xaeff00);onMat.emissiveIntensity=.77
  const hotMat=coat(0xfcfff7,.29,.06)
  hotMat.emissive.setHex(0xfffaaf);hotMat.emissiveIntensity=.89
  const ghost=coat(0x9592c5,.4,.1)
  const selected=basic(0x38f3ef)
  const lamp=basic(0xe4ff6a),off=coat(0x251f26)
  const pieces=rig.joint('step-bank')
  for(let i=0;i<8;i++) {
    const x=X(i)
    lights.push(place(body,box(8.2,1.65,.74,.35),off,x-3.12,20.1,11.46))
    for(let row=0;row<3;row++){
      const y=Y(row)-3.15,id=i+8*row
      const socket=rig.joint('pad-'+id,pieces,[x,y,11.31])
      wells[id]=place(socket,base,dark)
      pads[id]=place(socket,key,padMat,0,0,3.8)
    }
  }
  let last
  const pose=({bpm,tone,grid},at=-1,down=-1,hover=-1)=>{
    if(last!==bpm){lcd.draw(bpm);last=bpm}
    knobs[0].rotation.z=(.5-(bpm-70)/90)*4.56
    knobs[1].rotation.z=(.5-tone)*4.56
    for(let i=0;i<8;i++) lights[i].material=i===at?lamp:off
    for(let i=0;i<24;i++){
      const now=at===i%8
      pads[i].position.z=down===i?1.3:now && grid[i]?2.97:3.8
      pads[i].material=grid[i]?(now||down===i?hotMat:onMat):now || hover===i?ghost:padMat
      wells[i].material=hover===i?selected:dark
    }
  }
  return {...rig,pose,pads,knobs}
}
