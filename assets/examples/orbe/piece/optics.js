import * as T from 'three'
import {assembly,place,turned} from '../engine/form.js'
import {mix} from '../engine/score.js'

const TAU=Math.PI*2
const metal=(color,roughness,metalness=.84)=>new T.MeshStandardMaterial({color,roughness,metalness})
const black=(r=.3)=>metal(0x202021,r,.73)
function texture(size,paint) {
  const c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d')
  ctx.translate(size/2,size/2);ctx.scale(size/2,size/2)
  paint(ctx)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}
function label() {
  return texture(2048,c=>{
    c.fillStyle='#fafaf9';c.fillRect(-1,-1,2,2)
    const text=(title,a,arc,size,ink='#161716')=>{
      c.save()
      c.rotate(a-arc/2)
      c.textBaseline='middle';c.textAlign='center'
      c.fillStyle=ink;c.font='600 '+size+'px Arial, sans-serif'
      const advance=arc/(title.length-1)
      for (const ch of title) {
        c.fillText(ch,0,-.916)
        c.rotate(advance)
      }
      c.restore()
    }
    text('O R B E   ／   O P T I Q U E',0,1.34,.057)
    text('50 mm   1 : 1.4    A S P H.',Math.PI,1.28,.055)
    for (let s of [-1,1]) {
      c.save();c.rotate(Math.PI/2*s)
      c.beginPath();c.fillStyle='#11110f';c.arc(0,-.915,.016,0,TAU);c.fill()
      c.restore()
    }
  })
}
function glassTexture() {
  return texture(1024,c=>{
    const paint=(x,y,r,colors)=>{
      const g=c.createRadialGradient(x,y,0,x,y,r)
      for(const [t,col] of colors)g.addColorStop(t,col)
      c.fillStyle=g;c.fillRect(-1,-1,2,2)
    }
    paint(0,0,1,[[0,'#030814'],[.33,'#080e13'],[.55,'#101d23'],[.74,'#15302f'],[.765,'#0f2124'],[.89,'#050c0f'],[.98,'#193536'],[1,'#020305']])
    for(let i=0;i<20;i++){
      c.beginPath();c.arc(0,0,.27+i*.031,.37+i*.05,3.02+i*.09)
      c.strokeStyle=i%3===0?'#e6bb7530':'#8cdfce23';c.lineWidth=i%3===0?.003:.002;c.stroke()
    }
    paint(.36,.43,.6,[[0,'#de91232c'],[.68,'#fa962616'],[1,'#fd962600']])
    paint(-.38,-.31,.49,[[0,'#52b89955'],[.5,'#57d0b511'],[1,'#266c6800']])
    for (const [x,y,a,b,angle,color] of [
      [-.38,-.23,.095,.27,.86,'#b3ffdb50'],[-.32,-.3,.06,.24,.86,'#bcffe334'],
      [.43,.44,.09,.17,.67,'#ffc97940'],[.12,-.2,.08,.12,.86,'#a979cb28'],
      [-.165,.07,.046,.046,.3,'#bcfff968'],[-.12,.015,.018,.018,.8,'#fffff58a']
    ]) {c.save();c.beginPath();c.ellipse(x,y,a,b,angle,0,TAU);c.fillStyle=color;c.fill();c.restore()}
  })
}

// Sweep each blade between a polygonal aperture and its carrier.
// This is a visual iris study, not the internal drawing of a commercial lens.
function diaphragm(parent) {
  const leaves=11,U=6,V=14,points=[],colors=[],indices=[]
  const geo=new T.BufferGeometry()
  for(let leaf=0;leaf<leaves;leaf++){
    for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
      const n=points.length/3
      points.push(0,0,0)
      const b=(i===0?.21:.62+.32*i/U)*(.85+.14*Math.cos(leaf*TAU/leaves))
      colors.push(b,b,b)
      if(i<U && j<V) indices.push(n,n+U+1,n+1,n+1,n+U+1,n+U+2)
    }
  }
  geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const iris=new T.MeshStandardMaterial({color:0x3c4447,vertexColors:true,metalness:.52,roughness:.43,side:T.DoubleSide})
  const blade=place(parent,geo,iris,0,0,14)
  blade.name='eleven curved blades'
  function open(fstop) {
    let n=0
    const radius=22.25*1.4/fstop
    const aperture=radius/22.25
    const pos=geo.attributes.position
    for(let k=0;k<leaves;k++){
      for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
        const v=j/V,u=i/U
        const start=(k+u)/leaves*TAU
        const theta=start+(1-v)*(.1+.97*(1-aperture))+.22*v*(1-v)
        const inner=radius*Math.cos(Math.PI/leaves)/Math.cos((u-.5)*TAU/leaves)
        const r=mix(inner,28.45,v)
        pos.setXYZ(n++,Math.cos(theta)*r,Math.sin(theta)*r,.26*(u-.5)+.21*Math.sin(v*3.14))
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox()
  }
  return open
}

// Knurling lives in the silhouette. Each trough has two shoulders.
function fluted(radius,width,count) {
  const vertices=[],indices=[]
  const profile=[[.46,-width*.5],[0,-width*.5+.5],[0,width*.5-.5],[.46,width*.5]]
  for(let i=0;i<=count*4;i++) {
    const a=i/(4*count)*TAU,cut=[.27,0,0,.27][i%4]
    for(let j=0;j<4;j++){
      const [d,z]=profile[j],r=radius-d-cut
      const n=vertices.length/3
      vertices.push(r*Math.cos(a),r*Math.sin(a),z)
      if (j<3&&i<count*4)indices.push(n,n+4,n+1,n+1,n+4,n+5)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals()
  return g
}

export function optics() {
  const rig=assembly('ORBE / 50')
  const back=rig.joint('bayonet'),mid=rig.joint('focusing-barrel'),ring=rig.joint('aperture-ring')
  const stop=rig.joint('iris'),front=rig.joint('front-cell'),crown=rig.joint('engraved-rim')
  const onyx=black(.32), coal=metal(0x101012,.38,.59), edge=metal(0x525354,.22)
  const aluminum=metal(0xc6c2b8,.23),brass=metal(0xd69b4c,.24,.93)
  const shell=(part,inner,outer,z0,z1,mat,bevel=.25)=>{
    const b=Math.min(bevel,(z1-z0)*.4,(outer-inner)*.4)
    return place(part,turned([[inner,z0+b],[inner+b,z0],[outer-b,z0],[outer,z0+b],[outer,z1-b],[outer-b,z1],[inner+b,z1],[inner,z1-b],[inner,z0+b]],160),mat)
  }
  shell(back,19,29,-32,-25.3,aluminum,.38)
  shell(back,17,27,-32.3,-27,coal)
  shell(back,20,32,-25.5,-23.4,brass)
  shell(back,19,35.5,-23.45,-16.4,onyx,.66)
  shell(back,23,35.66,-22,-21.66,aluminum)
  shell(mid,22,37,-16.3,-12.7,onyx)
  shell(mid,22,36.86,-12.65,1.53,coal)
  shell(mid,22,38.5,.1,1.77,onyx)
  place(mid,fluted(38.62,12.6,184),black(.36),0,0,-6.4)
  shell(ring,24.8,38.9,1.95,11.83,onyx,.38)
  shell(ring,26,39.03,2.6,3.29,brass,.08)
  place(ring,fluted(39.24,6.5,160),black(.33),0,0,7.77)
  const red=metal(0xf13e1b,.23,.18)
  place(ring,new T.SphereGeometry(.95,28,16),red,0,38.78,10.2)
  shell(stop,26.75,38,12.05,16.3,black(.29))
  shell(stop,26.45,37.7,16.12,16.6,brass,.13)
  shell(stop,25.95,35.2,16.57,16.96,coal,.05)
  const open=diaphragm(stop)
  const map=glassTexture()
  const optic=new T.MeshBasicMaterial({map,toneMapped:false})
  place(stop,new T.CircleGeometry(26.4,160),optic,0,0,13.7)
  place(back,new T.CircleGeometry(19.2,96),optic,0,0,-24)
  const rear=place(back,new T.CircleGeometry(18.4,96),optic,0,0,-30)
  rear.rotation.y=Math.PI
  shell(front,25.7,39.5,17.1,22.6,onyx)
  shell(front,26.3,39.7,17.75,18.2,edge,.14)
  shell(front,25.7,28.75,22.5,23.8,edge)
  for(let i=0;i<6;i++)shell(front,25.5+i*.5,26.2+i*.5,22.74+i*.32,23.45+i*.32,i===0?brass:coal,.1)
  const lens=new T.MeshPhysicalMaterial({color:0x1c6e68,transparent:true,opacity:.17,roughness:.072,metalness:.73,clearcoat:1,clearcoatRoughness:.065,depthWrite:false})
  const dome=turned(Array.from({length:29},(_,i)=>{const r=(28-i)*26/28;return [r,24.7-3.4*(r/26)**2]}),144)
  const glass=place(front,dome,lens)
  glass.renderOrder=3
  shell(crown,28.44,39.63,22.76,27.1,onyx,.43)
  shell(crown,28.57,39.85,26.18,27.8,black(.26),.33)
  shell(crown,29.5,39.69,27.75,30.42,onyx,.54)
  shell(crown,29.05,29.64,27.4,30.54,brass,.15)
  shell(crown,37.19,37.87,29.91,30.59,edge,.07)
  shell(crown,38.3,39.25,29.94,30.81,black(.26),.16)
  for(let i=0;i<6;i++)shell(crown,28.18,28.95,23.45+i*.66,23.92+i*.66,i===5?edge:coal,.09)
  const inscription=label()
  const lettering=new T.MeshStandardMaterial({map:inscription,roughness:.52,metalness:.18,color:0x252525})
  // White text on charcoal with sharp contrast, independent of the environment.
  const c=inscription.image.getContext('2d')
  c.globalCompositeOperation='difference';c.fillStyle='#ffffff';c.fillRect(-1,-1,2,2)
  lettering.color.setHex(0xffffff)
  lettering.emissiveMap=inscription;lettering.emissive.setHex(0x777365)
  place(crown,new T.RingGeometry(30.05,36.96,200),lettering,0,0,30.465)
  const marker=place(crown,new T.CircleGeometry(.81,48),new T.MeshBasicMaterial({color:0xf4491c,toneMapped:false}),24.13,23.12,30.51)
  marker.name='witness mark'
  const sequence=[back,mid,ring,stop,front,crown]
  let previous
  function pose(fstop,split) {
    if(fstop!==previous) {open(fstop); previous=fstop}
    ring.rotation.z=-Math.log2(fstop/1.4)*.55
    for(let i=0;i<sequence.length;i++)sequence[i].position.z=(i-2.5)*split*19
  }
  pose(2.8,0)
  return {...rig,pose}
}
