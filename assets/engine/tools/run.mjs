import {parseArgs} from 'node:util'
import {spawnSync} from 'node:child_process'
import {compile} from './build.mjs'
import {serve} from './server.mjs'
import {at} from './common.mjs'

const help = [
 'node tools/run.mjs <command> [options]',
 'dev       Rebuild on refresh. --port 0 selects a free localhost port.',
 'preview   Serve one fixed build on localhost.',
 'build     Generate web/ and offline.html. Use --web-only for large or streamed media.',
 'check     Verify views and product interactions. --browser chrome,webkit',
 'model     Save/reload GLB, measure and photograph. --size 900 --references ./local-images',
 'poster    Render an authored static fallback. --width 1280 --height 720',
 'stills    Sample each shot. See samples.csv and contact.png.',
 'movie     Render the film. Optional --from 0 --to 48 (exclusive), --frames-only, --fresh.',
 'record    Perform the authored input sequence. Optional --pointers.',
 'pack      Run check and verify web.zip. --source adds an editable snapshot.',
 'Capture options: --width 1280 --height 720 --dpr 1 --fps 30 --seconds 6 --audio ./music.wav',
 'Tools: Node 22.12+, Python 3, local Chrome or Playwright browser. Video also requires FFmpeg/FFprobe.',
 'None of these commands publish online.'
].join('\n')

const flags={
  dev:['port'],preview:['port'],build:['web-only'],check:['browser','web-only'],
  model:['browser','size','references'],pack:['browser','source','web-only']
}
const common=['browser','width','height','dpr','fps','seconds']
flags.poster=['browser','width','height']
flags.stills=common
flags.movie=[...common,'from','to','frames-only','audio','fresh']
flags.record=[...common,'pointers','frames-only','audio']
async function main() {
  const [mode,...args]=process.argv.slice(2)
  if (!mode || mode==='help' || mode==='--help') return console.log(help)
  if (!Object.hasOwn(flags,mode)) throw Error('Unknown command: '+mode+'\n'+help)
  const options=Object.fromEntries(flags[mode].map(k=>[k,{type:['source','web-only','frames-only','pointers','fresh'].includes(k)?'boolean':'string'}]))
  const {values}=parseArgs({options,args,allowPositionals:false})
  const opt={mode,browser:'chrome',port:0,size:900,width:1280,height:720,dpr:1,fps:30,...values}
  for (const k of ['width','height','dpr','port','size','fps','seconds','from','to']) {
    if (opt[k]===undefined) continue
    const x=Number(opt[k])
    if (!Number.isFinite(x) || (k!=='seconds' && !Number.isSafeInteger(x)) || (['port','from'].includes(k)?x<0:x<=0)) throw Error('Invalid --'+k)
    opt[k]=x
  }
  if (opt.port>65535 || opt.dpr>4 || Math.max(opt.width*opt.dpr,opt.height*opt.dpr,opt.size)>16384) throw Error('Check size, DPR and port')
  if (!['check','pack'].includes(mode) && opt.browser.includes(',')) throw Error('Select one browser for this command')
  if (mode==='dev' || mode==='preview') {
    const refresh=()=>compile({single:false})
    const server=await serve(await refresh(),{port:opt.port,refresh:mode==='dev'?refresh:undefined})
    console.log(server.url)
    return
  }
  const b=await compile({single:!opt['web-only'] && ['check','pack','build'].includes(mode)})
  if (mode==='build') return
  if (mode==='check' || mode==='pack') {
    const {check}=await import('./check.mjs')
    await check(b,opt)
    if (mode==='pack') {
      const r=spawnSync(process.env.PYTHON || 'python3',[at('tools/pack.py'),b.id,...(opt.source?['--source']:[]),...(opt['web-only']?['--web-only']:[])],{stdio:'inherit'})
      if (r.error || r.status!==0) throw r.error || Error('Archive verification failed')
    }
  } else if (mode==='poster') {
    const {poster}=await import('./poster.mjs')
    await poster(b,opt)
  } else if (mode==='model') {
    const {model}=await import('./model.mjs')
    await model(b,opt)
  } else {
    const {capture}=await import('./capture.mjs')
    await capture(b,opt)
  }
}

main().catch(e=>{console.error(process.env.VERBOSE?e:e.message);process.exitCode=1})
