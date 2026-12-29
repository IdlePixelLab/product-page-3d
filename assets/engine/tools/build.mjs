import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {extname,relative} from 'node:path'
import {at,config,hash,output,safe,source} from './common.mjs'

export const mime={
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gif':'image/gif','.avif':'image/avif',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf',
  '.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.aac':'audio/aac','.wav':'audio/wav',
  '.glb':'model/gltf-binary','.ktx2':'image/ktx2','.bin':'application/octet-stream','.hdr':'application/octet-stream',
  '.json':'application/json','.txt':'text/plain; charset=utf-8','.ico':'image/x-icon','.wasm':'application/wasm'
}
const asText=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const asScript=s=>s.replace(/<\/script/gi,'<\\/script')
const asStyle=s=>s.replace(/<\/style/gi,'<\\/style')
async function variant(single,title) {
  const dir=at('dist','bundle')
  const loader=Object.fromEntries(Object.keys(mime).filter(s=>!/\.(js|css|json|html|txt)$/.test(s)).map(s=>[s,single?'dataurl':'file']))
  const buildResult=await build({
    absWorkingDir:at('.'),entryPoints:{app:'piece/main.js',style:'piece/style.css'},
    outdir:dir,assetNames:'media/[hash]',entryNames:'[name]-[hash]',
    bundle:true,write:false,minify:true,metafile:true,format:'iife',target:'es2022',charset:'utf8',
    loader,legalComments:'inline',logLevel:'silent'
  })
  const files=new Map(),styles=[],scripts=[]
  const hasThree=Object.keys(buildResult.metafile.inputs).some(p=>p.includes('three/build/') || p.includes('three/src/'))
  for (const f of buildResult.outputFiles) {
    const name=relative(dir,f.path).replaceAll('\\','/')
    if (name.endsWith('.css')) styles.push(single?'<style>'+asStyle(f.text)+'</style>':'<link rel="stylesheet" href="./'+name+'">')
    if (name.endsWith('.js')) scripts.push(single?'<script>'+asScript(f.text)+'</script>':'<script src="./'+name+'"></script>')
    if (!single) files.set(name,f.contents)
    else if (!/\.(js|css)$/.test(name)) throw Error('Unexpected loose asset in offline build: '+name)
  }
  const template=source('piece/index.html')
  for (const key of ['styles','app']) {
    if (template.split('<!--p3d:'+key+'-->').length!==2) throw Error('Missing or duplicate HTML slot '+key)
  }
  const page=template.replace(/\{\{asset:([^}]+)\}\}/g,(_,ref)=>{
    const ext=extname(ref).toLowerCase()
    if (!mime[ext] || ['.html','.js','.css'].includes(ext)) throw Error('Unsupported HTML asset '+ref)
    const bytes=readFileSync(safe(at('piece'),ref))
    if (single) return 'data:'+mime[ext].split(';')[0]+';base64,'+bytes.toString('base64')
    const name='media/'+hash(bytes).slice(0,20)+ext
    files.set(name,bytes)
    return './'+name
  }).replaceAll('{{title}}',()=>asText(title))
    .replace('<!--p3d:styles-->',()=>styles.join('\n')).replace('<!--p3d:app-->',()=>scripts.join('\n'))
  const engineLicense=source('PRODUCT-SHOWCASE-LICENSE.txt')
  let license=single?'\n<!-- ProductPage3D\n'+engineLicense.replaceAll('--','—')+'\n-->\n':''
  if (!single) files.set('PRODUCT-SHOWCASE-LICENSE.txt',Buffer.from(engineLicense))
  if (hasThree) {
    const text=source('node_modules/three/LICENSE')
    if (single) license+='\n<!-- Three.js\n'+text.replaceAll('--','—')+'\n-->\n'
    else files.set('THREE-LICENSE.txt',Buffer.from(text))
  }
  files.set(single?'offline.html':'index.html',Buffer.from(page+license))
  return files
}

export async function compile({single=true,quiet=false}={}) {
  const {title}=config()
  const files=new Map()
  for (const [name,bytes] of await variant(false,title)) files.set('web/'+name,bytes)
  if (single) for (const [name,bytes] of await variant(true,title)) files.set(name,bytes)
  const inventory=Object.fromEntries([...files].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([n,b])=>[n,{sha256:hash(b),size:b.length}]))
  const webInventory=Object.fromEntries(Object.entries(inventory).filter(([n])=>n.startsWith('web/')))
  const id=hash(JSON.stringify(webInventory)).slice(0,16)
  const dir=at('dist',id)
  for (const [n,b] of files) output(at(dir,n),b,true)
  output(at(dir,single?'inventory.json':'web-inventory.json'),JSON.stringify({id,inventory},null,2)+'\n',true)
  if (!quiet) console.log('Build',id,'→ dist/'+id+'/web/',single?' + offline.html ('+(inventory['offline.html'].size/1048576).toFixed(2)+' MiB)':'')
  return {id,dir,web:at(dir,'web'),offline:single?at(dir,'offline.html'):null,inventory}
}
