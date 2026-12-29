import * as T from 'three'
import {surface,connectStudio} from '../engine/surface.js'
import {rendererFor,resizeRenderer} from '../engine/light.js'
import {score,mix} from '../engine/score.js'
import {fixture} from './model.js'

const canvas=document.querySelector('#sample')
const renderer=rendererFor(canvas)
if (renderer) start()

function start() {
  const input=document.querySelector('input'), readout=document.querySelector('output')
  const scene=new T.Scene(),camera=new T.OrthographicCamera()
  const product=fixture()
  const key=new T.DirectionalLight(0xffffff,2.6)
  key.position.set(3,6,8)
  camera.position.set(42,-65,73);camera.lookAt(0,0,10)
  scene.add(product.root,key,new T.HemisphereLight(0xffffff,0xbbbbbb,1.6))
  const show=visible=>{
    canvas.hidden=input.parentElement.hidden=!visible
    document.querySelector('#fallback').hidden=visible
  }
  show(true)
  let angle=Number(input.value)
  const stage=surface({
    canvas,
    resize(v){
      resizeRenderer(renderer,v)
      const h=Math.max(70,78/v.aspect)
      Object.assign(camera,{left:-h*v.aspect/2,right:h*v.aspect/2,top:h/2,bottom:-h/2,near:.1,far:300})
      camera.updateProjectionMatrix()
    },
    draw(){
      product.pose(angle)
      readout.value=Math.round(angle)+'°'
      input.value=angle
      renderer.render(scene,camera)
    },
    status(s){show(s!=='lost');stage.request()}
  })
  input.addEventListener('input',()=>{angle=Number(input.value);stage.request()})
  const take=score(4,[
    {id:'open',at:0,frame:({e})=>mix(0,120,e)},
    {id:'shut',at:2,frame:({e})=>mix(120,0,e)}
  ])
  connectStudio({
    seconds:take.seconds,cuts:take.cuts,
    frame(t,view){angle=take.at(t,view);stage.paint()}, // Full viewport capture with DOM
    model(){return {object:fixture().root,toMetres:.001}}
  })
}
