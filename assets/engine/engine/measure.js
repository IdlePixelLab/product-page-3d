/** Compare axis-aligned extents in the neutral, assembled pose. Measurements are
 * [x,y,z] in millimetres. Ratios compare like views, e.g. lit area / display trim. */
export function compare(dimensions,rules=[]) {
  const read=([id,axis])=>{
    const i=['x','y','z'].indexOf(axis)
    const values=Object.hasOwn(dimensions,id)?dimensions[id]:undefined
    if (i<0 || !values || !Number.isFinite(values[i])) throw Error('Unknown part/axis: '+id+' '+axis)
    return values[i]
  }
  return rules.map(({label,part,over,expected,tolerance,source})=>{
    const value=read(part)/(over?read(over):1)
    if (!Number.isFinite(value) || !Number.isFinite(expected) || !(tolerance>=0) || !Number.isFinite(tolerance) || !label || !source) {
      throw Error('Each reference needs a label, valid extents, expected value, absolute tolerance and source')
    }
    return {label,source,unit:over?'ratio':'mm',expected,tolerance,value,delta:value-expected,pass:Math.abs(value-expected)<=tolerance+1e-9}
  })
}
