import sharp from 'sharp'
import {relative} from 'node:path'
import {withBrowser} from './browser.mjs'
import {output,at,root} from './common.mjs'
import {info} from './sheet.mjs'

export async function poster(build,opt) {
  const {width,height}=opt
  return withBrowser(build,opt.browser,async({open})=>{
    const f=await open({width,height,studio:true})
    const data=await f.page.evaluate(async args=>{
      const api=window.__P3D_REQUEST__.api
      if (!api.poster) throw Error('Provide poster(view) that redraws and returns a canvas or PNG data URL')
      const result=await api.poster(args)
      if (result instanceof HTMLCanvasElement) return result.toDataURL('image/png')
      return result
    },{width,height,aspect:width/height,tall:height>width})
    f.assertClean()
    if (typeof data!=='string' || !data.startsWith('data:image/png;base64,')) throw Error('Expected canvas or PNG data URL')
    const bytes=Buffer.from(data.split(',')[1],'base64')
    const meta=await info(bytes)
    if (meta.range<2 || meta.width!==width || meta.height!==height) throw Error('Empty poster or mismatched canvas size: '+JSON.stringify(meta))
    const file=at('out',build.id,'posters',width+'x'+height+'.webp')
    output(file,await sharp(bytes).webp({quality:94,alphaQuality:100,smartSubsample:true}).toBuffer())
    console.log('Poster →',relative(root,file))
  })
}
