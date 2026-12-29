import {strict as assert} from 'node:assert'
export async function ready({page}) {
  await page.waitForFunction(()=>document.querySelector('#optic')?.width>302 && !document.querySelector('nav').hidden)
}
export async function fallback({page}) {
  await page.locator('#still').waitFor({state:'visible'})
  assert.equal(await page.locator('nav').isVisible(),false)
}
export async function verify({page,snap,mobile}) {
  const click=selector=>mobile?page.locator(selector).tap():page.locator(selector).click()
  const dial=page.locator('#aperture')
  assert.equal(await dial.inputValue(),'200')
  await dial.press('ArrowRight');assert.equal(await dial.inputValue(),'300')
  await dial.press('End');assert.equal(await page.locator('#number').textContent(),'ƒ/16')
  await click('[data-mode="1"]');await page.waitForTimeout(1080)
  assert.equal(await page.locator('#paper').getAttribute('data-mode'),'1')
  await snap('structure')
  await click('[data-mode="2"]')
  await dial.press('Home')
  await page.waitForTimeout(550)
  await snap('near')
  await click('#focus')
  assert.equal(await page.locator('#focus').textContent(),'对焦近处')
  await page.waitForTimeout(120)
  await snap('far')
  await click('#reset')
  await click('#film')
  await page.waitForTimeout(450)
  await click('#film')
  const paused=await dial.inputValue()
  await page.waitForTimeout(90)
  assert.equal(await dial.inputValue(),paused)
  await click('#film')
  await page.waitForFunction(p=>document.querySelector('input').value!==p,paused)
  await click('#reset')
  assert.equal(await dial.inputValue(),'200')
  if (!mobile) {
    const b=await page.locator('#optic').boundingBox()
    const x=b.x+b.width*.52,y=b.y+b.height*.52
    await page.mouse.move(x,y);await page.mouse.down()
    await page.mouse.move(x+160,y+3,{steps:4})
    assert(Number(await dial.inputValue())>210)
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await page.mouse.up()
    assert.equal(await dial.inputValue(),'200')
  }
}
export const restored=ready
export const recordSeconds=7
export async function sequence({page}) {
  const rect=await page.locator('#aperture').boundingBox()
  const move=p=>page.mouse.move(rect.x+6+(rect.width-12)*p,rect.y+rect.height/2)
  const go=selector=>async()=>{
    const b=await page.locator(selector).boundingBox()
    await page.mouse.click(b.x+b.width*.5,b.y+b.height*.5)
  }
  const sweep=(start,a,b)=>[
    {at:start,run:async()=>{await move(a);await page.mouse.down()}},
    ...Array.from({length:26},(_,i)=>({at:start+.02+.048*i,run:()=>move(a+(b-a)*i/25)})),
    {at:start+1.28,run:()=>page.mouse.up()}
  ]
  return [...sweep(.35,2/7,.94),{at:1.83,run:go('[data-mode="1"]')},
    {at:3.2,run:go('[data-mode="2"]')},...sweep(3.45,.94,0),
    {at:5,run:go('#focus')},{at:6.24,run:go('#reset')}]
}
export async function recorded({page,steps}) {
  if(steps>59) assert.equal(await page.locator('#paper').getAttribute('data-mode'),'0')
}
