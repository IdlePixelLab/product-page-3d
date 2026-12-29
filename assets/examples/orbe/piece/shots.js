import {score,mix} from '../engine/score.js'

export const take=score(10,[
  {id:'incision',at:0,frame:({e,tall})=>({x:mix(-.37,-.08,e),y:mix(-.87,0,e),z:mix(-.36,0,e),split:0,p:mix(545,48,e),zoom:mix(tall?2.42:2.22,1.17,e)})},
  {id:'iris',at:2.8,frame:({e,u})=>({x:0,y:0,z:0,split:0,p:mix(48,626,e),zoom:1.17+.71*Math.sin(Math.PI*u)**2})},
  {id:'air',at:5,frame:({e,tall})=>({x:-.36*e,y:-1.15*e,z:(tall?-.34:.15)*e,split:e,p:mix(626,27,e),zoom:mix(1.17,1,e)})},
  {id:'join',at:7.5,frame:({e,tall})=>({x:mix(-.36,-.285,e),y:mix(-1.15,-.42,e),z:mix(tall?-.34:.15,.045,e),split:1-e,p:mix(27,200,e),zoom:1})}
])
