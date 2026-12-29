import {createHash,randomUUID} from 'node:crypto'
import {readFileSync,mkdirSync,renameSync,writeFileSync,lstatSync,existsSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,dirname,sep} from 'node:path'

export const root=fileURLToPath(new URL('../',import.meta.url))
export const at=(...s)=>resolve(root,...s)
export const source=p=>readFileSync(at(p),'utf8')
export const hash=b=>createHash('sha256').update(b).digest('hex')
export function config() {
  const value=JSON.parse(source('project.json'))
  if (!value.title?.trim()) throw Error('project.json needs title')
  return value
}
export function safe(folder,relative) {
  const start=resolve(folder), target=resolve(start,relative)
  if (!target.startsWith(start+sep)) throw Error('Expected a file inside '+start)
  for (let dir=target;dir!==start;dir=dirname(dir)) {
    if (lstatSync(dir,{throwIfNoEntry:false})?.isSymbolicLink()) throw Error('Unexpected symbolic link: '+dir)
  }
  return target
}
export function output(path,data,immutable=false) {
  const file=safe(at('.'),path)
  if (!file.startsWith(at('dist')+sep) && !file.startsWith(at('out')+sep)) throw Error('Only dist and out are writable')
  if (immutable && existsSync(file)) {
    if (hash(readFileSync(file))!==hash(data)) throw Error('Generated file was edited. Move it aside first: '+file)
    return
  }
  mkdirSync(dirname(file),{recursive:true})
  const temp=file+'.'+randomUUID()+'.tmp'
  writeFileSync(temp,data,{flag:'wx'})
  renameSync(temp,file)
}
export async function recipe(required=false) {
  const path=at('verify/route.mjs')
  if (existsSync(path)) return import(pathToFileURL(path).href)
  if (required) throw Error('Add verify/route.mjs with a route that uses actual inputs')
  return {}
}
