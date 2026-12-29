import {at,config,recipe,output} from './common.mjs'
import {withBrowser} from './browser.mjs'
import {sheet,info} from './sheet.mjs'
import assert from 'node:assert/strict'

async function contextCycle(page,selector) {
  return page.evaluate(async selector=>{
    const canvas=document.querySelector(selector)
    if (!canvas) return 'no canvas'
    const gl=canvas.getContext('webgl2')
    if (!gl) return 'no WebGL2'
    const ext=gl.getExtension('WEBGL_lose_context')
    if (!ext) return 'unsupported'
    const once=event=>new Promise((yes,no)=>{
      const timer=setTimeout(()=>no(Error('Timed out waiting for '+event)),6000)
      canvas.addEventListener(event,()=>{clearTimeout(timer);yes()},{once:true})
    })
    const lost=once('webglcontextlost')
    ext.loseContext(); await lost
    await new Promise(r=>setTimeout(r,150))
    const back=once('webglcontextrestored')
    ext.restoreContext(); await back
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))
    return gl.isContextLost()?'still lost':'restored'
  },selector)
}

export async function check(build,opt) {
  const hooks=await recipe()
  const options=config().check || {}
  const run=async({open,name,version})=>{
    const folder=at('out',build.id,'qa',name)
    const report={id:build.id,browser:name,version,route:!!hooks.verify,offline:!!build.offline,views:[]}
    const shots=[]
    const matrix=[
      {id:'wide',width:1440,height:900,route:true},
      {id:'touch',width:390,height:844,dpr:2,route:true},
      {id:'compact',width:320,height:640,reduced:true},
      {id:'side',width:844,height:390,mobile:true},
      ...(build.offline?[{id:'offline',width:1280,height:800,offline:true,route:true}]:[]),
      {id:'no-gl',width:390,height:844,noGL:true},
      {id:'no-js',width:1280,height:800,noJS:true}
    ]
    for (const v of matrix) {
      const f=await open(v)
      const item={...v,warnings:f.warnings,images:[]}
      const {page}=f
      const snap=async(label)=>{
        if (!/^[a-z0-9_-]+$/i.test(label)) throw Error('Use ASCII filenames for QA screenshots')
        const key=v.id+'-'+label
        if (shots.some(s=>s.label===key)) throw Error('Duplicate shot '+key)
        const image=await page.screenshot({type:'png',scale:'device'})
        const meta=await info(image)
        output(at(folder,key+'.png'),image)
        if (meta.range<2) throw Error('Uniform screen: '+key)
        item.images.push({label:key,...meta})
        shots.push({label:key,image})
      }
      const ctx={...f,name,assert,snap,view:v.id}
      const layout=async()=>{
        const m=await page.evaluate(()=>({
          width:innerWidth,documentWidth:document.documentElement.scrollWidth,
          text:document.body.innerText.trim().length,
          broken:[...document.images].filter(i=>i.complete && !i.naturalWidth).map(i=>i.alt)
        }))
        if (!options.horizontalScroll) assert(m.documentWidth<=m.width+1,'Unexpected horizontal overflow in '+v.id+' ('+m.documentWidth+' > '+m.width+')')
        assert(m.text>0 || m.broken.length===0 && await page.locator('img[alt]:visible').count()>0,'Missing visible fallback content in '+v.id)
        assert.equal(m.broken.length,0,'Broken image in '+v.id)
        return m
      }
      try {
        if (v.noJS || v.noGL) await hooks.fallback?.(ctx)
        else await hooks.ready?.(ctx)
        item.layout=await layout()
        await snap('first')
        if (v.route && hooks.verify) { await hooks.verify(ctx); await layout() }
        if (v.id==='wide') {
          await page.reload({waitUntil:'load'})
          await hooks.ready?.(ctx)
          if (options.contextSelector) {
            item.context=await contextCycle(page,options.contextSelector)
            if (!['unsupported','restored'].includes(item.context)) throw Error('WebGL cycle failed: '+item.context)
            if (item.context==='restored') {
              await hooks.restored?.(ctx)
              // A second loss catches invalid old render targets and duplicate listeners.
              const repeat=await contextCycle(page,options.contextSelector)
              assert.equal(repeat,'restored','Second context recovery failed')
              item.cycles=2
              await hooks.restored?.(ctx)
              await snap('restored')
            }
          }
        }
        if (v.id==='touch') {
          await page.setViewportSize({width:844,height:390})
          await page.waitForTimeout(150);await layout()
          await page.setViewportSize({width:v.width,height:v.height})
          await page.waitForTimeout(150);await layout()
          await hooks.rotated?.(ctx)
        }
        f.assertClean()
        report.views.push(item)
        console.log('  pass',name,v.id,item.context||'')
      } catch (e) {
        await page.screenshot({timeout:3500}).then(b=>output(at(folder,v.id+'-failure.png'),b)).catch(()=>{})
        throw Error(name+' '+v.id+': '+e.message,{cause:e})
      } finally {await page.close()}
    }
    await sheet(shots,at(folder,'contact.png'))
    if (!hooks.verify) console.warn('No product route in verify/route.mjs. Only basic checks ran.')
    output(at(folder,'report.json'),JSON.stringify(report,null,2)+'\n')
    console.log('QA → out/'+build.id+'/qa/'+name+'/')
    return report
  }
  const reports=[]
  for(const name of opt.browser.split(',')) reports.push(await withBrowser(build,name,run))
  return reports
}
