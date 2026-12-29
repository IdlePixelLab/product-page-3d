import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'

export async function ready({page}) {
  await page.waitForFunction(()=>document.querySelector('#unit.live') && document.querySelector('#step-0').style.getPropertyValue('--x')!=='')
}
export async function fallback({page,noGL}) {
  if (noGL) {
    const b=page.locator('#step-0')
    await b.tap()
    assert.equal(await b.getAttribute('aria-pressed'),'false')
  } else assert.match(await page.locator('body').innerText(),/三条音轨/)
}
const point=async(page,selector)=>{
  const b=await page.locator(selector).boundingBox()
  if (!b) throw Error('No target '+selector)
  return [b.x+b.width/2,b.y+b.height/2]
}
async function tap(ctx,selector){
  const pos=await point(ctx.page,selector)
  if(ctx.mobile)await ctx.page.touchscreen.tap(...pos)
  else await ctx.page.mouse.click(...pos)
}
export async function verify(ctx) {
  const {page,snap,mobile}=ctx
  const pad=page.locator('#step-0')
  assert.equal(await pad.getAttribute('aria-pressed'),'true')
  await tap(ctx,'#step-0')
  assert.equal(await pad.getAttribute('aria-pressed'),'false','Hit the actual 3D key')
  await pad.focus()
  await page.keyboard.press('ArrowRight');await page.keyboard.press('Space')
  assert.equal(await page.locator('#step-1').getAttribute('aria-pressed'),'true')
  if(!mobile){
    await page.mouse.move(...await point(page,'#step-1'));await page.mouse.down()
    await page.mouse.move(...await point(page,'#step-4'),{steps:15})
    assert.equal(await page.locator('#step-4').getAttribute('aria-pressed'),'true')
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await page.mouse.up()
    assert.equal(await page.locator('#step-1').getAttribute('aria-pressed'),'true')
    assert.equal(await page.locator('#step-4').getAttribute('aria-pressed'),'false')
  }
  await tap(ctx,'#play')
  await page.waitForFunction(()=>document.querySelectorAll('button.current').length===3)
  await page.locator('#bpm').press('End');await page.locator('#tone').press('Home')
  assert.equal(await page.locator('#tempo').textContent(),'160')
  await tap(ctx,'#shuffle');await snap('playing')
  await tap(ctx,'#play')
  assert.equal(await page.locator('#play').getAttribute('aria-pressed'),'false')
  const pending=page.waitForEvent('download')
  await tap(ctx,'#save')
  const download=await pending
  const pcm=await readFile(await download.path())
  assert.equal(pcm.toString('ascii',0,4),'RIFF')
  assert.equal(pcm.readUInt32LE(24),44100)
  assert.equal(pcm.length,44+2*Math.round(44100*240/160))
  assert(pcm.subarray(44).some(v=>v!==0))
  await tap(ctx,'#reset')
  assert.equal(await page.locator('#tempo').textContent(),'108')
}
export const restored=ready
export async function rotated(ctx) {
  await tap(ctx,'#step-0')
  assert.equal(await ctx.page.locator('#step-0').getAttribute('aria-pressed'),'false')
}
export const recordSeconds=5.5
export async function sequence(ctx){
  return [[.3,'#step-2'],[.95,'#step-7'],[1.4,'#step-19'],[1.9,'#play'],[3.3,'#shuffle'],[4.8,'#play']].map(([at,s])=>({at,run:()=>tap(ctx,s)}))
}
export async function recorded({page,steps}) {
  if (steps===6)assert.equal(await page.locator('#play').getAttribute('aria-pressed'),'false')
}
