import {spawnSync} from 'node:child_process'
import {renameSync,readSync,openSync,closeSync} from 'node:fs'
import {randomUUID,createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {at,output} from './common.mjs'

function fileHash(path){
  const hash=createHash('sha256'),chunk=Buffer.alloc(1<<20)
  const fd=openSync(path,'r')
  try {
    let n
    while ((n=readSync(fd,chunk,0,chunk.length,null)))hash.update(chunk.subarray(0,n))
  } finally {closeSync(fd)}
  return hash.digest('hex')
}

function tool(name,args) {
  const command=process.env[name.toUpperCase()] || name
  const r=spawnSync(command,args,{encoding:'utf8',maxBuffer:16*1024*1024})
  if (r.error || r.status!==0) throw Error(name+' failed. Install it or set '+name.toUpperCase()+'. '+(r.error?.message||r.stderr.trim().slice(-1600)))
  return r.stdout
}

export function encode(folder,{mode,width,height,fps,count,audio}) {
  if (width%2 || height%2) throw Error('H.264 delivery needs even width and height')
  const temp=at(folder,mode+'.'+randomUUID()+'.mp4')
  const dest=at(folder,mode+'.mp4')
  const frames=at(folder,'frames','%07d.png')
  const duration=count/fps
  tool('ffmpeg',['-v','error','-nostdin','-n','-framerate',String(fps),'-start_number','0','-i',frames,
    ...(audio?['-i',resolve(audio),'-map','0:v:0','-map','1:a:0','-af','apad','-c:a','aac','-b:a','192k','-ar','48000','-ac','2']:['-an']),
    '-t',String(duration),'-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setsar=1',
    '-c:v','libx264','-preset','medium','-crf','17','-g',String(fps),'-threads','6','-colorspace','bt709','-color_primaries','bt709',
    '-color_trc','bt709','-color_range','tv','-movflags','+faststart+write_colr','-map_metadata','-1',temp])
  const {streams}=JSON.parse(tool('ffprobe',['-v','error','-count_frames','-show_streams','-of','json',temp]))
  const v=streams.find(x=>x.codec_type==='video'), a=streams.find(x=>x.codec_type==='audio')
  if (!v || v.codec_name!=='h264' || v.width!==width || v.height!==height || +v.nb_read_frames!==count ||
      v.color_space!=='bt709' || v.color_primaries!=='bt709' || v.color_transfer!=='bt709' || v.pix_fmt!=='yuv420p' ||
      Math.abs(Number(v.duration)-duration)>.51/fps || !!audio!==!!a || (a && (a.codec_name!=='aac' || a.channels!==2 ||
      Math.abs(Number(a.duration)-duration)>.1))) throw Error('Encoded stream mismatch, inspect '+temp)
  renameSync(temp,dest)
  output(at(folder,'probe.json'),JSON.stringify({duration,count,width,height,sha256:fileHash(dest),audioSha256:audio?fileHash(resolve(audio)):null,streams},null,2)+'\n')
  return dest
}
