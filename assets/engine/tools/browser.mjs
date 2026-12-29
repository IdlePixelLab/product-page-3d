import {chromium,webkit,firefox} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {serve} from './server.mjs'

async function launch(name) {
  const executablePath=process.env.P3D_BROWSER_PATH || undefined
  if (name==='webkit') return webkit.launch({headless:true,executablePath})
  if (name==='firefox') return firefox.launch({headless:true,executablePath})
  if (!['chrome','chromium'].includes(name)) throw Error('Choose chrome, chromium, firefox or webkit')
  return chromium.launch({
    channel:name==='chrome' && !executablePath ? 'chrome' : undefined,
    executablePath, headless:true,
    args:['--mute-audio','--enable-webgl','--force-color-profile=srgb','--hide-scrollbars',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding',
      ...(process.platform==='darwin'?['--use-gl=angle','--use-angle=metal']:[])]
  })
}

export async function withBrowser(build,name,run) {
  const server=await serve(build)
  let browser
  try {
    browser=await launch(name)
    const version=browser.version()
    const open=async({width,height,dpr=1,mobile=width<640,reduced=false,offline=false,noJS=false,noGL=false,studio=false,clock=false,init}={})=>{
      const page=await browser.newPage({
        viewport:{width,height},deviceScaleFactor:dpr,isMobile:mobile && name!=='firefox',hasTouch:mobile,
        locale:'zh-CN',javaScriptEnabled:!noJS,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'
      })
      const issues=[],warnings=[]
      page.setDefaultTimeout(10000)
      page.setDefaultNavigationTimeout(30000)
      const short=s=>s.slice(0,400)
      page.on('console',m=>{
        if (m.type()==='error') issues.push(short(m.text()))
        if (m.type()==='warning' && warnings.length<8) warnings.push(short(m.text()))
      })
      page.on('pageerror',e=>issues.push(short(e.message+' '+(e.stack||''))))
      page.on('response',r=>{ if (r.status()>=400) issues.push('HTTP '+r.status()+' '+short(r.url())) })
      page.on('requestfailed',r=>{
        const s=r.failure()?.errorText || ''
        if (!/aborted|cancelled|canceled/i.test(s)) issues.push(short(s+' '+r.url()))
      })
      const url=offline?pathToFileURL(build.offline).href:server.url
      await page.route('**/*',route=>{
        const u=route.request().url()
        if (/^(data|blob):/.test(u) || (offline?u===url:u.startsWith(server.url))) return route.continue()
        issues.push('Unexpected dependency '+short(u))
        return route.abort()
      })
      if (noGL) await page.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(id,...args){
          return /webgl/i.test(id)?null:original.call(this,id,...args)
        }
      })
      if (studio) await page.addInitScript(()=>{window.__P3D_REQUEST__={mode:'studio'}})
      if (clock) {
        const start=new Date('2025-01-01T12:00:00Z')
        await page.clock.install({time:start})
        await page.clock.pauseAt(new Date(start.getTime()+1000))
      }
      if (init) await init(page)
      await page.goto(url,{waitUntil:'load'})
      const assertClean=()=>{if(issues.length)throw Error(issues.slice(0,5).join('\n'))}
      assertClean()
      if (!noJS) {
        await page.evaluate(async()=>{await document.fonts.ready})
        if (clock) await page.clock.runFor(64)
        else await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
      }
      if (studio) {
        await page.waitForFunction(()=>window.__P3D_REQUEST__?.api!=null,null,{timeout:10000}).catch(()=>{
          assertClean()
          throw Error('Studio unavailable. Check WebGL and connectStudio({frame, model, ...}) in the piece.')
        })
        await page.evaluate(async()=>{await window.__P3D_REQUEST__.api.ready})
      }
      assertClean()
      return {page,width,height,dpr,mobile,reduced,offline,noGL,noJS,issues,warnings,assertClean}
    }
    return await run({open,name,version})
  } finally {
    try { await browser?.close() } finally { await server.close() }
  }
}
