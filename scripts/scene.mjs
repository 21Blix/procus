// Original deterministic vector artwork. Regenerate with node scripts/scene.mjs.
import {writeFileSync} from 'node:fs'
let seed=256
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const stars=Array.from({length:220},()=>`<circle cx="${Math.round(rand()*1600)}" cy="${Math.round(rand()*510)}" r="${(.4+rand()).toFixed(1)}" opacity="${(.17+rand()*.54).toFixed(2)}"/>`).join('')
const ridges=[
  [485,80,'#506875'],[508,85,'#3f596b'],[526,94,'#30495b'],[548,95,'#233c4e'],[550,150,'#142c3b']
]
function ridge(base,amp,color,i){
  let d=''
  for(let x=-5;x<=1610;x+=5){
    const y=base+amp*(.42*Math.sin(x/163+i*1.8)+.22*Math.cos(x/83+i)+.1*Math.sin(x/27+i)+.04*Math.cos(x/7)+rand()*.024)
    d+=(d?' L':'M')+x+' '+y.toFixed(1)
  }
  return `<path d="${d} L1610 650 H-5Z" fill="${color}"/>`
}
const glints=Array.from({length:730},()=>{const y=rand()*280,x=rand()*1630
return `<path d="M${x.toFixed(1)} ${(617+y).toFixed(1)}h${(2+rand()*42).toFixed(1)}" stroke="${x>900&&x<1360?'#e8b59a':'#84a7a5'}" opacity="${(rand()*.20).toFixed(2)}"/>`}).join('')
function shore(side){
  let d='M0 930'
  for(let i=0;i<=650;i+=4){
    const y=680+i*.36+11*Math.sin(i/56)+4*Math.sin(i/13)
    d+=` L${i} ${y.toFixed(1)}`
    if(rand()>.67){const h=rand()*38*(1-i/680);d+=`l-3 -2 4 -${h.toFixed(1)} 3 ${h.toFixed(1)}`}
  }
  return `<path transform="${side?'translate(1600 -38) scale(-.85 1)':''}" d="${d}V930Z" fill="#0d202b"/>`
}
writeFileSync('public/stillwater.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#0b192c"/><stop offset=".4" stop-color="#244152"/><stop offset=".64" stop-color="#8a9290"/><stop offset=".75" stop-color="#d3a78e"/><stop offset="1" stop-color="#304650"/></linearGradient><radialGradient id="g"><stop stop-color="#ffd4a2" stop-opacity=".54"/><stop offset="1" stop-color="#efbb9f" stop-opacity="0"/></radialGradient><linearGradient id="l" x2="0" y2="1"><stop stop-color="#466574"/><stop offset="1" stop-color="#112532"/></linearGradient></defs><rect width="1600" height="900" fill="url(#s)"/><g fill="#e8f4f0">${stars}</g><ellipse cx="1180" cy="458" rx="520" ry="168" fill="url(#g)"/><circle cx="1205" cy="396" r="23" fill="#ead5b9"/>${ridges.map((r,i)=>ridge(...r,i)).join('')}<path fill="url(#l)" d="M0 617 Q500 613 900 618T1600 615V900H0Z"/>${glints}${shore(false)}${shore(true)}</svg>`)
