// Compiled separately. The GLTF exporter, importer and lighting rig never ship in the page.
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {fit} from '../engine/form.js'
import {cards,disposeTree} from '../engine/light.js'
const session=window.__P3D_REQUEST__
const views={front:[0,0,1],right:[1,0,0],back:[0,0,-1],left:[-1,0,0],top:[0,1,0],angle:[.65,.5,1]}
session.inspect=async resolution=>{
  if (!session.api.model) throw Error('Supply a model() callback returning {object, toMetres}')
  const {object,toMetres,animations=[]}=await session.api.model()
  if (!object?.isObject3D || !Number.isFinite(toMetres) || toMetres<=0) throw Error('Set object and positive toMetres')
  const unit=new T.Group()
  unit.name='metres'
  unit.scale.setScalar(toMetres)
  unit.add(object.clone(true))
  const binary=await new GLTFExporter().parseAsync(unit,{binary:true,onlyVisible:true,animations,trs:true})
  const url=await new Promise((ok,no)=>{
    const reader=new FileReader()
    reader.onload=()=>ok(reader.result);reader.onerror=no
    reader.readAsDataURL(new Blob([binary]))
  })
  // Re-import the exact GLB to catch missing materials, empty nodes and scale errors.
  const imported=await new GLTFLoader().parseAsync(binary,'')
  const model=imported.scene
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.setSize(resolution,resolution,false)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  const scene=new T.Scene()
  scene.background=new T.Color(0xb5b5b5)
  const env=cards(renderer,[
    {at:[-4,4,2],size:[3,6],power:5},{at:[3,1,1],size:[1.7,7],power:3},
    {at:[0,4,-3],size:[6,3],power:4},{at:[0,-3,3],size:[5,2],power:.8}
  ],{ground:0x777777})
  scene.environment=env.texture
  scene.add(model,new T.HemisphereLight(0xffffff,0xaaaaaa,.65))
  const light=new T.DirectionalLight(0xffffff,1.65)
  light.position.set(-3,5,4); scene.add(light)
  model.updateMatrixWorld(true)
  const measure=o=>new T.Box3().setFromObject(o,true).getSize(new T.Vector3()).multiplyScalar(1000).toArray().map(a=>Number(a.toFixed(5)))
  const dimensions=Object.create(null)
  dimensions.$all=measure(model)
  let meshes=0,triangles=0
  model.traverse(o=>{
    if (o.isMesh) {
      meshes++
      triangles+=(o.geometry.index || o.geometry.attributes.position).count*(o.isInstancedMesh?o.count:1)/3
    }
    const id=o.userData.partId
    if (id) {
      if (Object.hasOwn(dimensions,id)) throw Error('Duplicate GLB part '+id)
      dimensions[id]=measure(o)
    }
  })
  if (!meshes || !triangles) throw Error('The exported model is empty')
  const pictures={}
  for (const [id,direction] of Object.entries(views)) {
    const camera=new T.OrthographicCamera()
    if (id==='top') camera.up.set(0,0,-1)
    camera.position.fromArray(direction)
    camera.lookAt(0,0,0)
    fit(camera,model,{aspect:1,fill:.84})
    renderer.render(scene,camera)
    pictures[id]=renderer.domElement.toDataURL('image/png').split(',')[1]
  }
  env.dispose();disposeTree(model);renderer.dispose()
  return {data:url.split(',')[1],pictures,dimensions,meshes,triangles,animations:imported.animations.map(a=>a.name)}
}
