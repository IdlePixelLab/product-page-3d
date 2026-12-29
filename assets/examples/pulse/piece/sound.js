// The live pads and exported loop share the very same PCM generator. Original synthesized kit.
const rate=44100
function random(seed) {return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)}
function percussion(kind,tone) {
  const wave=new Float32Array(Math.floor([.5,.26,.11][kind]*rate))
  const noise=random(411+kind)
  let low=0,phase=0
  const tau=2*Math.PI
  for(let i=0;i<wave.length;i++){
    const t=i/rate,n=noise()
    low+=(n-low)*(.071+.29*tone)
    const snap=n-low
    const fade=Math.min(t*3700,1,(wave.length-i)/130)
    if (kind===0) {
      phase+=tau*(43+tone*16+148*Math.exp(-t*44))/rate
      wave[i]=fade*(Math.sin(phase)*Math.exp(-t*10)*.82+snap*.12*Math.exp(-t*121))
    }
    if (kind===1)wave[i]=fade*(.38*snap*Math.exp(-t*17)+.39*Math.exp(-t*32)*Math.sin(t*tau*(161+tone*85)))
    if (kind===2)wave[i]=fade*(.24*snap+.041*Math.sign(Math.sin(t*tau*5051))*Math.sin(t*tau*3773))*Math.exp(-t*(27+(1-tone)*45))
  }
  return wave
}
export const kit=tone=>[0,1,2].map(r=>percussion(r,tone))
export const beat=bpm=>30/bpm
export function render(samples,grid,bpm) {
  const length=Math.round(rate*beat(bpm)*8)
  const data=new Float32Array(length)
  for (let s=0;s<8;s++)for(let row=0;row<3;row++){
    if (!grid[row*8+s]) continue
    const at=Math.round(length*s/8),wave=samples[row]
    for(let j=0;j<wave.length;j++) data[(at+j)%length]+=wave[j]*.76
  }
  const bytes=new ArrayBuffer(44+2*length)
  const view=new DataView(bytes)
  const str=(i,v)=>{for(let j=0;j<v.length;j++)view.setUint8(i+j,v.charCodeAt(j))}
  const u16=(i,v)=>view.setUint16(i,v,true)
  const u32=(i,v)=>view.setUint32(i,v,true)
  str(0,'RIFF');u32(4,36+length*2);str(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1)
  u32(24,rate);u32(28,rate*2);u16(32,2);u16(34,16);str(36,'data');u32(40,length*2)
  for(let j=0;j<length;j++)view.setInt16(44+2*j,32767*Math.max(-1,Math.min(1,data[j])),true)
  return bytes
}
export function player({read,signal}) {
  const pending=new Set()
  let audio,buffers,interval,next,index=0,running=false,queue=[],current=-1,previousTone=-1
  function prepare() {
    if(!audio)audio=new AudioContext()
    if(audio.state==='suspended')audio.resume().catch(()=>signal('点击播放以启用声音'))
    const {tone}=read()
    if(tone!==previousTone) {
      previousTone=tone
      buffers=kit(tone).map(data=>{
        const buffer=audio.createBuffer(1,data.length,rate)
        buffer.copyToChannel(data,0)
        return buffer
      })
    }
  }
  function strike(row,time=audio.currentTime,volume=.76) {
    const source=audio.createBufferSource(),gain=audio.createGain()
    source.buffer=buffers[row]
    gain.gain.value=volume
    source.connect(gain);gain.connect(audio.destination)
    pending.add(source)
    source.onended=()=>{pending.delete(source);source.disconnect();gain.disconnect()}
    source.start(time)
  }
  function advance() {
    const {grid,bpm}=read()
    if (next<audio.currentTime-.15) next=audio.currentTime+.01
    while (next<audio.currentTime+.065){
      for(let row=0;row<3;row++) if (grid[row*8+index]) strike(row,next)
      queue.push([next,index])
      next+=beat(bpm)
      index=(index+1)%8
    }
  }
  function stop() {
    running=false;clearInterval(interval);queue=[];current=-1;index=0
    for(const source of pending)source.stop()
    pending.clear()
  }
  function play(){
    if (running) return
    prepare();running=true;next=audio.currentTime+.018
    advance();interval=setInterval(advance,24)
  }
  function step() {
    if(!running)return -1
    while(queue.length && queue[0][0]<=audio.currentTime+.008)current=queue.shift()[1]
    return current
  }
  return {play,stop,step,isPlaying:()=>running,update(){if(audio)prepare()},tap(row){prepare();strike(row)}}
}
