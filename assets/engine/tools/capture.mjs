import {readFileSync,existsSync,appendFileSync} from 'node:fs'
import {relative} from 'node:path'
import {at,hash,output,recipe,root,source,safe} from './common.mjs'
import {withBrowser} from './browser.mjs'
import {sheet,info} from './sheet.mjs'
import {encode} from './video.mjs'

export function plan(cuts,seconds,fps) {
  if (!Number.isFinite(seconds) || seconds<=0 || !Number.isInteger(fps) || fps<1) throw Error('Set seconds and a positive integer fps')
  const count=Math.round(seconds*fps)
  if (count<1) throw Error('Clip shorter than one frame')
  const list=cuts?.length?cuts.filter(c=>c.at<seconds):[{id:'take',at:0}]
  if (list[0]?.at!==0) throw Error('First shot must start at zero')
  const shots=list.map(({id,at},i)=>{
    const from=Math.ceil(at*fps-1e-7),to=i===list.length-1?count:Math.ceil(list[i+1].at*fps-1e-7)
    if (!id || !Number.isFinite(from) || to<=from) throw Error('Shot shorter than one frame or invalid order: '+id)
    return {id,from,to,tests:[...new Set([from,Math.floor((from+to-1)/2),to-1])]}
  })
  return {count,shots}
}

const pad=i=>String(i).padStart(7,'0')
const esc=s=>'"'+String(s).replaceAll('"','""')+'"'
function ledger(file) {
  if (!existsSync(file)) return new Map()
  const result=new Map()
  for(const row of readFileSync(file,'utf8').split('\n')) {
    const [id,digest,range,seconds]=row.split(' ')
    if (/^\d+$/.test(id) && /^[0-9a-f]{64}$/.test(digest) && Number.isFinite(+range) && +seconds>0) {
      result.set(+id,{digest,range:+range,seconds:+seconds})
    }
  }
  return result
}

/** Only trusted inputs are counted. Optional indicator follows the event received in
 * the real page, so a missed hit cannot be disguised by compositing a cursor later. */
async function actions(page,pointers) {
  await page.addInitScript(show=>{
    const log=window.__P3D_INPUTS__=[]
    let dot
    for (const key of ['pointerdown','pointermove','pointerup','pointercancel','keydown']) {
      addEventListener(key,e=>{
        if (!e.isTrusted) return
        if (key!=='pointermove') log.push({key,x:e.clientX,y:e.clientY,target:e.target.id||e.target.tagName,at:performance.now()})
        if (!show || key==='keydown') return
        if (!dot) {
          dot=document.createElement('div')
          dot.setAttribute('aria-hidden','true')
          dot.style.cssText='position:fixed;pointer-events:none;z-index:2147483647;width:18px;height:18px;border-radius:100%;border:2px solid #fff;box-shadow:0 0 0 1px #0005,0 2px 8px #0004;transform:translate(-50%,-50%)'
          document.body.append(dot)
        }
        dot.style.left=e.clientX+'px';dot.style.top=e.clientY+'px'
        dot.style.background=e.buttons?'#fff9':'#0002'
        dot.style.display=key==='pointercancel'?'none':'block'
      },true)
    }
  },pointers)
}

export async function capture(build,opt) {
  const {mode,width,height,fps,dpr}=opt
  const record=mode==='record',proof=mode==='stills'
  const hooks=record?await recipe(true):{}
  return withBrowser(build,opt.browser,async({open,name,version})=>{
    const f=await open({width,height,dpr,studio:!record,clock:record,init:record?p=>actions(p,opt.pointers):null})
    const {page}=f
    if (record && !hooks.sequence) throw Error('Add sequence(ctx) to verify/route.mjs for actual page recording')
    const meta=record?{seconds:hooks.recordSeconds}:await page.evaluate(()=>{
      const {seconds,cuts,frame}=window.__P3D_REQUEST__.api
      if (!frame) throw Error('Missing studio frame(t,view) callback')
      return {seconds,cuts}
    })
    const seconds=opt.seconds??meta.seconds
    const {count,shots}=plan(meta.cuts,seconds,fps)
    if (!record && seconds>meta.seconds+1e-8) throw Error('Requested duration exceeds the score')
    const description={id:build.id,mode,width:width*dpr,height:height*dpr,dpr,seconds,fps,count,browser:name,version,
      capture:hash(source('tools/capture.mjs')),route:record?hash(source('verify/route.mjs')):null,
      pointers:record && opt.pointers,shots}
    const id=hash(JSON.stringify(description)).slice(0,12)
    const folder=at('out',build.id,'takes',mode+'-'+description.width+'x'+description.height+'-'+id)
    output(at(folder,'take.json'),JSON.stringify(description,null,2)+'\n',true)
    const journal=safe(at('.'),at(folder,'completed.log'))
    const log=record?new Map():ledger(journal)
    const framePath=i=>at(folder,'frames',pad(i)+'.png')
    const stats={drawn:0,reused:0}
    let clock=0,action=0
    const ctx={...f,seconds,fps,count}
    const steps=record?await hooks.sequence(ctx):[]
    if (record && (!Array.isArray(steps)||!steps.length||steps.some((s,i)=>!Number.isFinite(s.at)||s.at<0||s.at<(steps[i-1]?.at??0)||typeof s.run!=='function'))) throw Error('Sequence needs ordered {at,run} steps')
    const advance=async next=>{const ms=Math.round(next*1000);if(ms>clock) await page.clock.runFor(ms-clock);clock=ms}
    async function draw(i) {
      const file=framePath(i)
      const old=log.get(i)
      if (!opt.fresh && !record && !proof && old && existsSync(file) && hash(readFileSync(file))===old.digest) { stats.reused++;return }
      const t=i/fps
      const start=performance.now()
      let bytes
      if (record) {
        while (action<steps.length && steps[action].at<=t+1e-9) {
          const step=steps[action++];await advance(step.at);await step.run(ctx)
        }
        await advance(t)
      } else {
        const data=await page.evaluate(async args=>{
          const result=await window.__P3D_REQUEST__.api.frame(args.t,args)
          if (result instanceof HTMLCanvasElement) return result.toDataURL('image/png').split(',')[1]
          if (typeof result==='string' && result.startsWith('data:image/png;base64,')) return result.split(',')[1]
          return null
        },{t,i,fps,width:width*dpr,height:height*dpr,aspect:width/height,tall:height>width})
        if (data) bytes=Buffer.from(data,'base64')
      }
      bytes ||= await page.screenshot({type:'png',scale:'device'})
      f.assertClean()
      const meta=await info(bytes)
      if (meta.width!==description.width || meta.height!==description.height) throw Error('Wrong frame size '+meta.width+'x'+meta.height+'. Return a full-size canvas, or nothing for the viewport.')
      output(file,bytes)
      const elapsed=Math.max(.000001,(performance.now()-start)*.001)
      const row={digest:hash(bytes),range:meta.range,seconds:elapsed}
      appendFileSync(journal,[i,row.digest,row.range,row.seconds].join(' ')+'\n')
      log.set(i,row)
      if (proof) await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r(true))))
      stats.drawn++
    }
    const tests=record
      ? [...new Set(Array.from({length:9},(_,i)=>Math.round(i*(count-1)/8)))]
      : shots.flatMap(s=>s.tests)
    const from=opt.from??0,to=opt.to??count
    if (record && (from || to!==count)) throw Error('Record in one pass to preserve real input state')
    if (from>=to || to>count) throw Error('Use a non-empty frame interval inside [0,'+count+')')
    if (proof) {
      // Warm up shaders separately, then time the actual samples.
      await draw(0)
      const cold=log.get(0).seconds
      for (const i of tests) await draw(i)
      const lines=shots.map(s=>[description.width+'x'+description.height,esc(s.id),(s.to-s.from)/fps,fps,s.tests.map(i=>log.get(i).seconds.toFixed(6)).join(' ')].join(','))
      output(at(folder,'samples.csv'),'画幅,镜头,秒数,帧率,每帧实测秒数\n'+lines.join('\n')+'\n')
      stats.cold=cold
    } else {
      for (let i=from;i<to;i++) {
        await draw(i)
        if ((i-from+1)%120===0) console.log(mode,i+1,'/',to)
      }
    }
    if (record) {
      const inputs=await page.evaluate(()=>window.__P3D_INPUTS__)
      output(at(folder,'inputs.json'),JSON.stringify(inputs,null,2)+'\n')
      if (!inputs.some(e=>e.key==='pointerdown'||e.key==='keydown')) throw Error('No trusted interaction captured')
      await hooks.recorded?.({...ctx,inputs,steps:action})
    }
    f.assertClean()
    await page.close()
    const covered=proof?tests:Array.from({length:to-from},(_,j)=>from+j)
    const flat=covered.filter(i=>log.get(i)?.range<2)
    const different=new Set(covered.map(i=>log.get(i)?.digest)).size
    const report={...stats,from,to,different,flat}
    if (flat.length) console.warn(flat.length,'uniform frames. Review transitions in capture.json')
    if (different===1 && covered.length>1) console.warn('All sampled frames are identical')
    output(at(folder,'capture.json'),JSON.stringify(report,null,2)+'\n')
    const sampleSet=new Set(covered)
    const portrait=height>width
    await sheet(tests.filter(i=>sampleSet.has(i)).map(i=>({label:pad(i)+'   '+(i/fps).toFixed(3)+'s',image:framePath(i)})),at(folder,'contact.png'),portrait?{w:270,h:480,columns:4}:{})
    console.log(mode,stats.drawn,'drawn',stats.reused,'reused →',relative(root,folder))
    if (!proof && from===0 && to===count && !opt['frames-only']) {
      const video=encode(folder,{...description,audio:opt.audio})
      console.log('Verified',relative(root,video))
    }
    return {folder,report}
  })
}
