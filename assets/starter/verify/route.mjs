// This file runs only in local Playwright. Replace selectors and assertions for your new piece.
export async function ready({page}) {
  await page.locator('#sample').waitFor({state:'visible'})
}
export async function fallback({page}) {
  await page.locator('#fallback').waitFor({state:'visible'})
}
export async function verify({page,assert,mobile,snap}) {
  const input=page.locator('input')
  assert.equal(await input.inputValue(),'54')
  if (mobile) await input.tap({position:{x:12,y:8}})
  else await input.press('End')
  await page.waitForFunction(()=>document.querySelector('output').value!=='54°')
  assert.notEqual(await input.inputValue(),'54')
  await snap('move')
  await input.press('Home')
  await page.waitForFunction(()=>document.querySelector('output').value==='0°')
}
export const restored=ready
export const recordSeconds=3
export async function sequence({page}) {
  const b=await page.locator('input').boundingBox()
  const x=t=>b.x+8+(b.width-16)*t
  const move=t=>page.mouse.move(x(t),b.y+b.height*.5)
  return [
    {at:.12,run:async()=>{await move(.4);await page.mouse.down()}},
    ...Array.from({length:28},(_,i)=>({at:.2+i*.06,run:()=>move(.4+i*.6/27)})),
    {at:1.92,run:()=>page.mouse.up()},
    {at:2.4,run:()=>page.keyboard.press('Home')}
  ]
}
