/** Optional handoff from an HTMLVideoElement to a live interaction.
 * The page owns the transition, exact frame-to-pose mapping and play button.
 * Pause any other component that changes src/currentTime while this has ownership. */
export function handoff(video) {
  let held=null,clip
  return {
    get held(){return held!==null},
    take(){
      if (held) return held
      if (video.readyState<2 || video.seeking) throw Error('Wait for a decoded frame and a completed seek')
      // Never expose currentSrc in the snapshot. An offline film can be a multi-MiB data URL.
      clip=video.currentSrc
      held=Object.freeze({
        time:video.currentTime,wasPlaying:!video.paused && !video.ended,
        rate:video.playbackRate
      })
      video.pause()
      return held
    },
    async release(){
      if (!held) return
      const state=held
      if (clip!==video.currentSrc) throw Error('The clip changed. Cancel this handoff and load a new shot.')
      if (Math.abs(state.time-video.currentTime)>.001) {
        await new Promise((ok,no)=>{
          const ctl=new AbortController()
          let timer
          const finish=err=>{ctl.abort();clearTimeout(timer);err?no(err):ok()}
          video.addEventListener('seeked',()=>finish(),{once:true,signal:ctl.signal})
          video.addEventListener('error',()=>finish(Error('Could not restore video')),{once:true,signal:ctl.signal})
          timer=setTimeout(()=>finish(Error('Video seek timed out')),6000)
          try{video.currentTime=state.time}catch(e){finish(e)}
        })
      }
      if (held!==state) return
      video.playbackRate=state.rate
      held=null;clip=undefined
      if(state.wasPlaying) {
        try {await video.play()}
        catch (error) {return {...state,requiresPlay:true,error}}
      }
      return {...state,requiresPlay:false}
    },
    cancel(){held=null;clip=undefined}
  }
}
