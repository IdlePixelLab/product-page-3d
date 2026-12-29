import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {batchRigid} from '../engine/batch.js'
import {handoff} from '../engine/handoff.js'

test('baking respects picks, local transforms and leaves source editable',()=>{
  const assembly=new T.Group(), common=new T.MeshStandardMaterial()
  assembly.rotation.z=.3;assembly.position.set(3,4,5)
  for(const id of ['left','right']){
    const g=new T.Group()
    g.position.x=id==='left'?-2:2;g.userData.partId=id
    for (const y of [0,1,2]) {
      const mesh=new T.Mesh(new T.BoxGeometry(),common);mesh.position.y=y;g.add(mesh)
    }
    assembly.add(g)
  }
  const baked=batchRigid(assembly)
  assert.deepEqual([baked.before,baked.after],[6,2])
  assert.deepEqual(baked.root.children.map(o=>o.userData.partId),['left','right'])
  const a=new T.Box3().setFromObject(assembly,true), b=new T.Box3().setFromObject(baked.root,true)
  assert.ok(a.max.distanceTo(b.max)<1e-5 && a.min.distanceTo(b.min)<1e-5)
  assert.equal(assembly.children[0].children.length,3)
  baked.dispose()
  assembly.children[0].scale.x=-1
  assert.throws(()=>batchRigid(assembly))
})

class Clip extends EventTarget {
  readyState=3;paused=false;playbackRate=.5;currentSrc='clip.mp4';at=4.2
  get currentTime(){return this.at}
  set currentTime(t){this.at=t;queueMicrotask(()=>this.dispatchEvent(new Event('seeked')))}
  pause(){this.paused=true}
  async play(){this.paused=false}
}
test('film resumes at an unchanged time and rate, with a paused clip remaining paused',async()=>{
  const v=new Clip(),h=handoff(v)
  assert.equal(h.take().wasPlaying,true)
  assert(!('src' in h.take()))
  assert.equal(h.take().wasPlaying,true)
  assert(v.paused)
  v.currentTime=14;v.playbackRate=2
  const r=await h.release()
  assert(!r.requiresPlay && !v.paused);assert.equal(v.currentTime,4.2);assert.equal(v.playbackRate,.5)
  v.pause();h.take();await h.release();assert(v.paused)
})
test('blocked playback is surfaced and changing a clip cannot seek into another product',async()=>{
  const v=new Clip(),h=handoff(v)
  v.play=async()=>{throw Error('blocked')}
  h.take();assert((await h.release()).requiresPlay)
  h.take();v.currentSrc='next.mp4'
  await assert.rejects(h.release());h.cancel();assert(!h.held)
})
