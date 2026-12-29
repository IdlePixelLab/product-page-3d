import {build as bundle} from 'esbuild'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {validateBytes} from 'gltf-validator'
import {at,source,output} from './common.mjs'
import {withBrowser} from './browser.mjs'
import {info,sheet} from './sheet.mjs'
import {compare} from '../engine/measure.js'

export async function model(build,opt) {
  const {outputFiles}=await bundle({entryPoints:[at('tools/inspector.js')],bundle:true,minify:true,format:'iife',write:false})
  return withBrowser(build,opt.browser,async({open,name,version})=>{
    const f=await open({width:1100,height:860,studio:true})
    await f.page.addScriptTag({content:outputFiles[0].text})
    const {data,pictures,...stats}=await f.page.evaluate(size=>window.__P3D_REQUEST__.inspect(size),opt.size)
    f.assertClean()
    const bytes=Buffer.from(data,'base64')
    const folder=at('out',build.id,'model')
    const validation=await validateBytes(bytes,{maxIssues:100})
    const {numErrors,numWarnings}=validation.issues
    const rules=existsSync(at('verify/measurements.json'))?JSON.parse(source('verify/measurements.json')):[]
    const comparisons=compare(stats.dimensions,rules)
    const report={id:build.id,browser:name,version,...stats,numErrors,numWarnings,comparisons,validation}
    output(at(folder,'model.glb'),bytes)
    output(at(folder,'report.json'),JSON.stringify(report,null,2)+'\n')
    const images=[],pairs=[]
    for (const [label,base64] of Object.entries(pictures)) {
      const image=Buffer.from(base64,'base64')
      if ((await info(image)).range<2) throw Error('Uniform model view '+label)
      output(at(folder,label+'.png'),image)
      images.push({label,image})
      if (opt.references) {
        const ref=['png','jpg','jpeg','webp'].map(ext=>resolve(opt.references,label+'.'+ext)).find(p=>existsSync(p))
        if (ref) pairs.push({label:label+' / reference',image:ref},{label:label+' / geometry',image})
      }
    }
    await sheet(images,at(folder,'six-views.png'),{w:420,h:420})
    if (opt.references && !pairs.length) throw Error('Use front/right/back/left/top/angle.png, .jpg, .jpeg or .webp')
    if (pairs.length) await sheet(pairs,at(folder,'reference-review.png'),{columns:2,w:560,h:480})
    console.log('GLB',stats.meshes,'meshes',stats.triangles,'triangles',stats.dimensions.$all.join(' × '),'mm,',numErrors,'errors,',numWarnings,'warnings → out/'+build.id+'/model/')
    if (numErrors) throw Error('GLB validation failed. See report.json')
    if (comparisons.length) console.log('Measurements',comparisons.filter(r=>r.pass).length+'/'+comparisons.length)
    if (comparisons.some(r=>!r.pass)) throw Error('Out of tolerance: '+comparisons.filter(r=>!r.pass).map(r=>r.label).join(', '))
  })
}
