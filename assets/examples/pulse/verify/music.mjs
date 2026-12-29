// Optional eight-second film score. Run node verify/music.mjs, then pass --audio out/pulse.wav to movie.
import {render,kit} from '../piece/sound.js'
import {basic,defaultTone,filmBpm,filmBars} from '../piece/pattern.js'
import {output} from '../tools/common.mjs'
const loop=Buffer.from(render(kit(defaultTone),basic(0),filmBpm))
const track=Buffer.concat([loop.subarray(0,44),...Array(filmBars).fill(loop.subarray(44))])
track.writeUInt32LE(track.length-8,4);track.writeUInt32LE(track.length-44,40)
output('out/pulse.wav',track)
console.log('out/pulse.wav',filmBpm,'BPM',(track.length-44)/(2*44100),'seconds')
