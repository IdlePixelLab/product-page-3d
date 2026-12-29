import {Box3, Group, LatheGeometry, Mesh, Vector2, Vector3, Raycaster, Matrix4, MathUtils} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export function box(w,h,d,r,segments=3) {
  if (![w,h,d].every(v=>v>0) || r<0 || r>Math.min(w,h,d)/2) throw Error('Check stock and fillet radius')
  return new RoundedBoxGeometry(w,h,d,segments,r)
}

/** Mill profile from back to front, in [radius,z], about +Z. Repeat the first
 * point to close a ring section. Use more sections at a polished silhouette. */
export function turned(profile,segments=96) {
  return new LatheGeometry(profile.map(p=>new Vector2(...p)),segments).rotateX(Math.PI/2)
}

export function place(parent,geometry,material,x=0,y=0,z=0) {
  const mesh=new Mesh(geometry,material)
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}

/** IDs live on intentional parts only. A pivot is expressed in its parent's space.
 * Add geometry relative to that pivot or use group.attach to keep world transforms. */
export function assembly(name='assembly') {
  const root=new Group(), parts=new Map()
  root.name=name
  function bind(id,object) {
    if (typeof id!=='string' || !id || parts.has(id) || object.userData.partId) throw Error('Duplicate or missing part id: '+id)
    object.name=id; object.userData.partId=id
    parts.set(id,object)
    return object
  }
  function joint(id,parent=root,position=[0,0,0]) {
    const node=bind(id,new Group())
    node.position.fromArray(position)
    parent.add(node)
    return node
  }
  const ray=new Raycaster()
  function hit(camera,{nx,ny},targets=[root]) {
    camera.updateWorldMatrix(true,false)
    root.updateWorldMatrix(true,true)
    ray.setFromCamera({x:nx,y:ny},camera)
    for (const item of ray.intersectObjects(targets,true)) {
      let part, visible=true
      for(let o=item.object;o;o=o.parent) {
        if (!o.visible) visible=false
        if (!part && o.userData.partId) part=o
      }
      if (visible) return {...item,part,id:part?.userData.partId}
    }
  }
  return {root,parts,bind,joint,hit}
}

/** Oriented camera-space bounds for rigid parts. Use once per setup, not every frame.
 * For deformed/skinned work pass per-pose sampled bounds, or override the shot. */
export function fit(camera,object,{aspect,fill=.85,center=[.5,.5],depthPad=1.2}={}) {
  if (!(aspect>0) || !(fill>0)) throw Error('fit needs positive aspect and fill')
  if (camera.parent && !camera.parent.isScene) throw Error('Use a world-space camera for fit')
  const space = new Matrix4().makeRotationFromQuaternion(camera.quaternion).invert()
  const bounds=new Box3(), transform=new Matrix4()
  object.updateWorldMatrix(true,true)
  object.traverseVisible(o=>{
    if (!o.geometry || !(o.isMesh || o.isLine || o.isPoints)) return
    const source = o.isInstancedMesh ? o : o.geometry
    if (!source.boundingBox) source.computeBoundingBox()
    const b=source.boundingBox.clone().applyMatrix4(transform.multiplyMatrices(space,o.matrixWorld))
    bounds.union(b)
  })
  if (bounds.isEmpty()) throw Error('Cannot fit an empty object')
  const size=bounds.getSize(new Vector3()), mid=bounds.getCenter(new Vector3())
  const span=Math.max(size.y,size.x/aspect)/fill || 1
  const depth=Math.max(size.z,span*.01)
  let dist, plane
  if (camera.isOrthographicCamera) {
    camera.left=-span*aspect/2; camera.right=-camera.left
    camera.top=span/2; camera.bottom=-camera.top; camera.zoom=1
    dist=depth+span; plane=span
  } else if (camera.isPerspectiveCamera) {
    camera.aspect=aspect
    const slope=2*Math.tan(MathUtils.degToRad(camera.getEffectiveFOV())/2)
    dist=span/slope+depth*depthPad/2; plane=dist*slope
  } else throw Error('Expected a perspective or orthographic camera')
  mid.x+=(.5-center[0])*plane*aspect; mid.y+=(center[1]-.5)*plane; mid.z+=dist
  camera.position.copy(mid.applyQuaternion(camera.quaternion))
  camera.near=Math.max(span*.0001,dist-depth*depthPad)
  camera.far=dist+depth*depthPad+span
  camera.updateProjectionMatrix(); camera.updateMatrixWorld()
  return {span,dist,size}
}
