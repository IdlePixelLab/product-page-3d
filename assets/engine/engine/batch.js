import {Group,Mesh,Matrix3,Matrix4} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

/** Optional bake of a rigid, single-purpose subtree. Source stays editable.
 * Preserves explicit part boundaries, even when material is shared. Replace the
 * input with the result below the same parent in a separate runtime model.
 * Custom deformation, animation, layers, clones with negative scale, instancing,
 * groups with multiple materials and custom mesh callbacks need a dedicated path. */
export function batchRigid(source) {
  const batches=new Map(), root=new Group()
  source.updateWorldMatrix(true,true)
  root.name=source.name
  root.position.copy(source.position)
  root.quaternion.copy(source.quaternion)
  root.scale.copy(source.scale)
  root.userData={...source.userData}
  const fromWorld=source.matrixWorld.clone().invert()
  const transform=new Matrix4()
  let input=0
  if (source.isMesh) throw Error('Use a static Group as the batch root')
  source.traverseVisible(o=>{
    if (o!==source && (o.animations?.length || o.isLight || o.isCamera || o.isLine || o.isPoints || o.isSprite)) {
      throw Error('Unsupported non-rigid or non-mesh child: '+o.name)
    }
    if(!o.isMesh) return
    const {geometry:g,material:m}=o
    if (o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(m) || o.morphTargetInfluences ||
        g.drawRange.start!==0 || Number.isFinite(g.drawRange.count) || m.transparent || m.isShaderMaterial) {
      throw Error('Only full, opaque, unskinned, single-material rigid meshes can be baked: '+o.name)
    }
    transform.multiplyMatrices(fromWorld,o.matrixWorld)
    if(new Matrix3().setFromMatrix4(transform).determinant()<=0) throw Error('Mirrored or collapsed transform: '+o.name)
    let part
    for (let p=o;p && p!==source;p=p.parent) if (p.userData.partId){part=p;break}
    const attrs=Object.entries(g.attributes).map(([k,a])=>[k,a.itemSize,a.normalized,a.array.constructor.name])
    const key=JSON.stringify([part?.uuid,m.uuid,!!g.index,attrs,o.renderOrder,o.frustumCulled,o.castShadow,o.receiveShadow,o.layers.mask])
    if (!batches.has(key))batches.set(key,{part,ref:o,geometries:[]})
    batches.get(key).geometries.push(g.clone().applyMatrix4(transform))
    input++
  })
  const groups=new Map()
  for(const {part,ref,geometries} of batches.values()){
    let parent=root
    if (part) {
      if (!groups.has(part)){
        const g=new Group()
        g.name=part.name;g.userData={...part.userData};groups.set(part,g);root.add(g)
      }
      parent=groups.get(part)
    }
    const merged=mergeGeometries(geometries,false)
    if(!merged)throw Error('Incompatible attributes, provide a custom batch')
    const m=new Mesh(merged,ref.material)
    m.renderOrder=ref.renderOrder;m.frustumCulled=ref.frustumCulled
    m.castShadow=ref.castShadow;m.receiveShadow=ref.receiveShadow;m.layers.mask=ref.layers.mask
    parent.add(m)
    geometries.forEach(g=>g.dispose())
  }
  return {root,before:input,after:batches.size,dispose(){root.traverse(o=>o.geometry?.dispose())}}
}
