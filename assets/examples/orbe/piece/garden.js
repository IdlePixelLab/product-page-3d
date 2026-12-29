// Original, deterministic layered drawing. Blur is an expressive depth cue, not an optical simulation.
function seed(n) {return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
const tau=Math.PI*2
function bloom(c,r,x,y,s,angle,hue) {
  c.save(); c.translate(x,y); c.rotate(angle); c.scale(s,s)
  const rnd=seed(r)
  function shade(a,l) {return 'hsla('+hue+',92%,'+l+'%,'+a+')'}
  for(let j=0;j<10;j++){
    c.save()
    c.rotate(j*2.39996)
    c.scale(.7+.33*rnd(),1-j*.038)
    const edge=[]
    for(let i=0;i<=96;i++) {
      const t=i/96
      const q=(t-.5)*1.8
      const dist=(.88+Math.sin(t*Math.PI)*.14+.02*Math.sin(t*75)+.007*Math.sin(120*t)+.015*rnd())
      edge.push([Math.sin(q)*dist*.8,-Math.cos(q)*dist])
    }
    const path=new Path2D()
    path.moveTo(0,0)
    path.bezierCurveTo(-.35,-.12,-.86,-.38,...edge[0])
    for(const xy of edge)path.lineTo(...xy)
    path.bezierCurveTo(.74,-.39,.35,-.18,0,0)
    const gradient=c.createRadialGradient(0,-.08,.02,0,0,1.2)
    for (const [a,b] of [[0,10],[.25,23],[.57,47],[.82,59],[1,80]])gradient.addColorStop(a,shade(.83,b+(rnd()-.6)*13))
    c.fillStyle=gradient; c.fill(path)
    c.strokeStyle='rgba(255,205,111,.6)';c.lineWidth=.006;c.stroke(path)
    c.clip(path)
    const glow=c.createLinearGradient(-.7,0,.6,0)
    const colors=['#61100555','#ffac5c33','#63140944','#f5581844','#ffc6843d','#86160722','#ffaf5860']
    colors.forEach((k,i)=>glow.addColorStop(i/6,k))
    c.fillStyle=glow;c.fillRect(-1,-1,2,2)
    for(let k=0;k<330;k++){
      const [a,b]=edge[Math.floor(rnd()*edge.length)]
      const slope=rnd()*.08
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(a*.36-.08,-.31,a*.74+slope,b*.77,a,b)
      c.lineWidth=.0009+rnd()*.003
      c.strokeStyle=rnd()>.39?'#ffdaa513':'#69152018'
      c.stroke()
    }
    c.restore()
  }
  const disc=c.createRadialGradient(0,0,0,0,0,.23)
  disc.addColorStop(0,'#703309');disc.addColorStop(.41,'#34130d');disc.addColorStop(1,'#42130600')
  c.fillStyle=disc;c.fillRect(-.24,-.24,.48,.48)
  for(let i=0;i<220;i++){
    const a=rnd()*tau,t=.09+rnd()*.12
    const x=t*Math.cos(a),y=t*Math.sin(a)
    c.beginPath();c.moveTo(x*.5,y*.5);c.quadraticCurveTo(x-.015,y*.72,x,y)
    c.lineWidth=.003;c.strokeStyle='#ffbf5499';c.stroke()
    c.beginPath();c.ellipse(x,y,.003+rnd()*.006,.006+rnd()*.006,a,0,tau)
    c.fillStyle=rnd()>.35?'#ffc556':'#b85011';c.fill()
  }
  c.restore()
}

export function garden(canvas) {
  const c=canvas.getContext('2d')
  let layers,w,h,tall,cached
  const layer=draw=>{
    const out=document.createElement('canvas')
    out.width=w;out.height=h
    draw(out.getContext('2d'))
    return out
  }
  function build(width,height) {
    w=canvas.width=width;h=canvas.height=height;tall=w<h
    const r=seed(754)
    const flowers=tall?
      [[.645,.49,.29,.14,18],[.187,.345,.164,-.17,28],[.9,.7,.21,.12,6]]:
      [[.685,.51,.265,.11,17],[.38,.315,.157,-.14,28],[.958,.76,.19,.11,6]]
    layers=flowers.map(([a,b,d,angle,hue],i)=>layer(l=>{
      const x=w*a,y=h*b,s=Math.min(w,h)*d
      const line=l.createLinearGradient(x-s,y,x+s,h)
      line.addColorStop(0,'#5d6d39');line.addColorStop(1,'#122f26')
      l.strokeStyle=line;l.lineWidth=.026*s
      l.beginPath();l.moveTo(x,y);l.bezierCurveTo(x+.042*w,y+s*.82,x-s*.5,h-s*.8,x+.06*w,h+s*.2);l.stroke()
      bloom(l,811+i*22,x,y,s,angle,hue)
    }))
    const backdrop=layer(l=>{
      const grad=l.createLinearGradient(0,0,w,h)
      grad.addColorStop(0,'#10251f');grad.addColorStop(.31,'#0d3833');grad.addColorStop(.78,'#47573a');grad.addColorStop(1,'#07272a')
      l.fillStyle=grad;l.fillRect(0,0,w,h)
      for(let i=0;i<100;i++){
        const x=r()*w,y=r()*h,s=(r()*.22+.04)*w
        const ink=['#d1b45b30','#00868c28','#000a0c67','#99713230'][i%4]
        const light=l.createRadialGradient(x,y,0,x,y,s)
        light.addColorStop(0,ink);light.addColorStop(1,ink.slice(0,-2)+'00')
        l.fillStyle=light;l.fillRect(x-s,y-s,2*s,2*s)
      }
    })
    layers.push(backdrop);cached=''
  }
  return function draw(fstop,focus) {
    const scale=Math.min(1.7,devicePixelRatio,1800/Math.max(1,canvas.clientWidth,canvas.clientHeight))
    const width=Math.round(canvas.clientWidth*scale),height=Math.round(canvas.clientHeight*scale)
    if (!width || !height) return
    if (width!==w || height!==h) build(width,height)
    const key=fstop.toFixed(2)+'/'+focus
    if (key===cached)return
    cached=key
    c.drawImage(layers[3],0,0)
    const aperture=1.4/fstop
    const unit=Math.min(w,h)
    const rnd=seed(83153)
    c.globalCompositeOperation='screen'
    for(let i=0;i<159;i++){
      const x=w*rnd(),y=h*rnd(),sz=unit*(.001+(.004+.052*rnd())*aperture)
      const g=c.createRadialGradient(x,y,0,x,y,sz)
      const col=i%5===0?'#b9f4da':'#ffe2a2'
      g.addColorStop(0,col+'39');g.addColorStop(.84,col+'2a');g.addColorStop(.94,col+'3e');g.addColorStop(1,col+'00')
      c.fillStyle=g;c.fillRect(x-sz,y-sz,sz*2,sz*2)
    }
    c.globalCompositeOperation='source-over'
    for(const i of [1,2,0]){
      const blur=focus===i?0:(i===2?1.6:1)*unit*.019*aperture
      c.filter=blur>.6?'blur('+blur+'px)':'none'
      c.drawImage(layers[i],0,0)
    }
    c.filter='none'
    const gradient=c.createLinearGradient(0,0,tall?0:w,tall?h:0)
    gradient.addColorStop(0,'#000e0fbf');gradient.addColorStop(.53,'#00000000')
    gradient.addColorStop(1,tall?'#040c0fec':'#00000010')
    c.fillStyle=gradient;c.fillRect(0,0,w,h)
  }
}
