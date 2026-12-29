import * as T from 'three'
import {assembly,box,place} from '../engine/form.js'

// Millimetres. Front faces the local +Z axis. The hinge is parented in millimetres.
export function fixture() {
  const rig=assembly('test-piece')
  const body=new T.MeshStandardMaterial({color:0x818993,roughness:.42,metalness:.34})
  const shell=new T.MeshStandardMaterial({color:0xd4d7d6,roughness:.46,metalness:.25})
  rig.bind('base',place(rig.root,box(48,32,4,1.3),body,0,0,-2))
  const hinge=rig.joint('hinge',rig.root,[0,16,.35])
  rig.bind('cover',place(hinge,box(48,32,1.7,.74),shell,0,-16,.85))
  const pose=degrees=>{hinge.rotation.x=-T.MathUtils.degToRad(degrees)}
  return {...rig,pose}
}
