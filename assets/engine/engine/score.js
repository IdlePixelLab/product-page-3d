/** Unitless interpolation and a seekable clock. No DOM, camera, or frame-rate assumptions. */
export const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = t => t * t * (3 - 2 * t)
export const ramp = (a, b, v) => smooth(clamp((v-a)/(b-a)))
export const damp = (a, b, speed, dt) => mix(a,b,1-Math.exp(-speed * dt))

/** Cuts are half open. At the final endpoint the last shot gets u=1. */
export function score(seconds, shots) {
  if (!Number.isFinite(seconds) || seconds <= 0 || !shots?.length || shots[0].at !== 0) {
    throw Error('Give the score a positive duration and start the first shot at 0')
  }
  const ids = new Set()
  const plan = shots.map(({at, id, frame}, i) => {
    const end = shots[i+1]?.at ?? seconds
    if (!Number.isFinite(at) || at >= end || !id || ids.has(id) || typeof frame !== 'function') {
      throw Error('Each shot needs a unique id, increasing start and frame function')
    }
    ids.add(id)
    return Object.freeze({at, end, id, frame})
  })
  return {
    seconds, cuts: plan.map(({at,id}) => ({at,id})),
    at(time, view = {}) {
      if (!Number.isFinite(time)) throw Error('Expected a time in seconds')
      const t = clamp(time, 0, seconds)
      const shot = plan.findLast(s => t >= s.at)
      const u = (t-shot.at)/(shot.end-shot.at)
      return shot.frame({...view, id:shot.id, t, u, e:smooth(u), local:t-shot.at})
    }
  }
}

/** The owner drives time (RAF, video.currentTime, or a virtual clock). Interaction
 * never advances movie time. Return resumes the exact earlier play/pause state. */
export function transport(duration, {loop=false} = {}) {
  if (!(duration>0) || !Number.isFinite(duration)) throw Error('Invalid duration')
  let t = 0, playing = false, holding = false
  const state = () => ({time:t, playing:playing && !holding, holding})
  const seek = time => {
    if (!Number.isFinite(time)) throw Error('Expected a time in seconds')
    t = clamp(time,0,duration)
    return state()
  }
  return {
    state, seek,
    play() { if (t >= duration) t = 0; playing = true; return state() },
    pause() { playing = false; return state() },
    take() { holding = true; return state() },
    release() { holding = false; return state() },
    tick(dt) {
      if (!Number.isFinite(dt) || dt < 0) throw Error('Expected non-negative elapsed seconds')
      if (!playing || holding) return state()
      t += dt
      if (loop) t %= duration
      else if (t >= duration) { t = duration; playing = false }
      return state()
    }
  }
}
