import sharp from 'sharp'
import {output} from './common.mjs'

export async function info(bytes) {
  const pixels=sharp(bytes)
  const {width,height}=await pixels.metadata()
  const rgb=await pixels.resize(64,64,{fit:'fill'}).ensureAlpha().toColourspace('srgb').raw().toBuffer()
  const low=[255,255,255,255],high=[0,0,0,0]
  for (let i=0;i<rgb.length;i++){
    const c=i%4
    low[c]=Math.min(low[c],rgb[i]);high[c]=Math.max(high[c],rgb[i])
  }
  return {width,height,range:Math.max(...high.map((v,i)=>v-low[i]))}
}

export async function sheet(items,to,{columns=3,w=420,h=300,background='#18191b'}={}) {
  if (!items.length) return
  const gap=10, footer=27
  const layers=[]
  for (const [i,{label,image}] of items.entries()) {
    const x=gap+(w+gap)*(i%columns),y=gap+(h+footer+gap)*Math.floor(i/columns)
    const png=await sharp(image).resize(w,h,{fit:'contain',background}).png().toBuffer()
    const safe=label.replace(/[<>&]/g,'_')
    const caption=Buffer.from('<svg width="'+w+'" height="'+footer+'"><text x="4" y="18" fill="#e7e7e7" font-family="sans-serif" font-size="13">'+safe+'</text></svg>')
    layers.push({input:png,left:x,top:y},{input:caption,left:x,top:y+h})
  }
  const bytes=await sharp({create:{width:gap+(w+gap)*columns,height:gap+(h+gap+footer)*Math.ceil(items.length/columns),channels:3,background}}).composite(layers).png().toBuffer()
  output(to,bytes)
}
