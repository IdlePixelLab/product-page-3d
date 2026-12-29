import {createServer} from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {extname} from 'node:path'
import {safe} from './common.mjs'
import {mime} from './build.mjs'

export function byteRange(value,size) {
  if (!value) return [0,size-1]
  const m=/^bytes=(\d*)-(\d*)$/.exec(value)
  if (!m || (!m[1] && !m[2])) return null
  const begin=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]))
  const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1
  return begin<=end && begin<size ? [begin,end] : null
}

export async function serve(build,{port=0,refresh}={}) {
  let current=build
  const server=createServer(async(req,res)=>{
    const stop=(status,headers={})=>res.writeHead(status,headers).end()
    if (!['GET','HEAD'].includes(req.method)) return stop(405)
    try {
      const url=new URL(req.url,'http://127.0.0.1/')
      let name=decodeURIComponent(url.pathname.slice(1)) || 'index.html'
      if (name==='index.html' && refresh) {
        try {current=await refresh()}
        catch(e){console.error(e.message);return stop(500)}
      }
      if (!Object.hasOwn(current.inventory,'web/'+name)) return stop(404)
      const file=safe(current.web,name)
      const s=statSync(file)
      if (!s.isFile()) return stop(404)
      const range=byteRange(req.headers.range,s.size)
      if (!range && req.headers.range) return stop(416,{'Content-Range':'bytes */'+s.size})
      const [start,end]=range ?? [0,-1]
      if (req.headers.range) res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+s.size)
      res.writeHead(req.headers.range?206:200,{'Content-Type':mime[extname(file)]||'application/octet-stream',
        'Content-Length':end-start+1,'Cache-Control':'no-store','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'})
      if (req.method==='HEAD' || !s.size) return res.end()
      const stream=createReadStream(file,{start,end})
      stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res)
    } catch { if (!res.headersSent) stop(404); else res.destroy() }
  })
  await new Promise((ok,no)=>server.once('error',no).listen(port,'127.0.0.1',ok))
  return {
    url:'http://127.0.0.1:'+server.address().port+'/',
    close:()=>new Promise(ok=>{server.close(ok);server.closeAllConnections()})
  }
}
