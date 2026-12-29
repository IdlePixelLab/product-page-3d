import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {score,transport,damp} from '../engine/score.js'
import {assembly,box,place,fit,turned} from '../engine/form.js'
import {point} from '../engine/pointer.js'
import {compare} from '../engine/measure.js'
import {byteRange} from '../tools/server.mjs'
import {plan} from '../tools/capture.mjs'
import {at,safe} from '../tools/common.mjs'

test('deterministic hard cuts and per-aspect frame choices',()=>{
  const t=score(3,[
    {id:'one',at:0,frame:({u})=>u},
    {id:'two',at:1,frame:({e,tall})=>e+(tall?10:2)}
  ])
  assert.equal(t.at(-.4),0)
  assert.equal(t.at(1),2)
  assert.equal(t.at(2,{tall:true}),10.5)
  assert.equal(t.at(3.2),3)
  assert.equal(t.at(.1),.1)
  assert.throws(()=>score(3,[{id:'a',at:2,frame:()=>0}]))
  assert.throws(()=>score(3,[{id:'a',at:0,frame:()=>0},{id:'a',at:2,frame:()=>0}]))
  assert.throws(()=>t.at(NaN))
})
test('hold/resume retains time and earlier play intent, regardless of pause duration',()=>{
  const t=transport(6)
  t.play();t.tick(2);t.take();t.take();t.tick(400)
  assert.deepEqual(t.state(),{time:2,holding:true,playing:false})
  t.release();assert.equal(t.tick(.25).time,2.25)
  t.pause();t.take();t.release();assert.equal(t.tick(1).time,2.25)
  t.play();assert.equal(t.tick(22).playing,false)
  const l=transport(8,{loop:true})
  l.play();assert.equal(l.tick(12).time,4)
  assert.throws(()=>l.tick(-1))
})
test('approach rate is frame-rate independent',()=>{
  let a=0
  for(let i=0;i<120;i++) a=damp(a,1,12,1/120)
  assert.ok(Math.abs(a-damp(0,1,12,1))<1e-10)
})
test('oriented perspective and orthographic fits enclose all box corners in both aspects',()=>{
  for(const camera of [new T.OrthographicCamera(),new T.PerspectiveCamera(38)]) {
    for (const aspect of [.46,2.3]) {
      const mesh=new T.Mesh(box(80,40,2,.8))
      mesh.position.set(-70,23,12)
      mesh.rotation.set(.6,1,.2)
      camera.position.set(12,44,146);camera.lookAt(0,0,0)
      fit(camera,mesh,{aspect,fill:.86})
      for(const x of [-40,40]) for(const y of [-20,20]) for(const z of [-1,1]){
        const v=new T.Vector3(x,y,z).applyMatrix4(mesh.matrixWorld).project(camera)
        assert(Math.abs(v.x)<=.86001 && Math.abs(v.y)<=.86001 && Math.abs(v.z)<=1)
      }
    }
  }
  assert.throws(()=>box(5,1,2,1))
  assert(turned([[3,0],[3,5]]).attributes.position.count>100)
})
test('named parent pivot, ray hits and hidden part filtering',()=>{
  const rig=assembly()
  const joint=rig.joint('tilt')
  const part=place(joint,box(1,1,1,.05),new T.MeshBasicMaterial())
  const camera=new T.PerspectiveCamera(50,1,.1,30);camera.position.z=5
  assert.equal(rig.hit(camera,{nx:0,ny:0}).id,'tilt')
  assert.throws(()=>rig.bind('tilt',part))
  joint.visible=false;assert.equal(rig.hit(camera,{nx:0,ny:0}),undefined)
})
test('coordinate conversion is independent of DPR and CSS offsets',()=>{
  const p=point({getBoundingClientRect:()=>({width:200,height:120,left:66,top:94})},{clientX:166,clientY:154})
  assert.equal(p.nx,0);assert.equal(p.ny,0)
})
test('ratio drift is distinguishable from absolute dimensions',()=>{
  const rule={label:'screen',part:['lit','x'],over:['frame','x'],source:'test drawing',expected:.86,tolerance:.008}
  assert(compare({lit:[44.34],frame:[51.44]},[rule])[0].pass)
  assert(!compare({lit:[44.34],frame:[52.54]},[rule])[0].pass)
  assert.throws(()=>compare({},[rule]))
})
test('fractional cut boundaries allocate each output frame exactly once',()=>{
  const {count,shots}=plan([{at:0,id:'x'},{at:1.01,id:'y'},{at:2.01,id:'z'}],3.03,24)
  assert.equal(count,73)
  assert.equal(shots.reduce((n,s)=>n+s.to-s.from,0),count)
  assert.equal(shots[1].from,25)
  assert.equal(shots[0].to,shots[1].from)
  assert.throws(()=>plan([{at:0,id:'x'},{at:.001,id:'y'}],.001,24))
})
test('range requests allow seeking and reject bad data',()=>{
  assert.deepEqual(byteRange('bytes=-3',10),[7,9])
  assert.deepEqual(byteRange('bytes=3-99',10),[3,9])
  assert.deepEqual(byteRange('bytes=2-',10),[2,9])
  for(const value of ['bytes=10-','bytes=-0','bytes=3-1','bytes=-','bytes=2-3,5-6','x']) assert.equal(byteRange(value,10),null)
})
test('asset paths stay inside their workspace',()=>{
  assert.equal(safe(at('piece'),'sub/view.png'),at('piece/sub/view.png'))
  assert.throws(()=>safe(at('piece'),'../project.json'))
})
