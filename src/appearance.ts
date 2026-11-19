import {current,duration,elapsed,reconcile,command,streak,type Config,type Session} from './timer'
export function liveStreak(history:Session[],active:Session|null,now:number,zone:string){
  if(!active)return streak(history,now,zone)
  const snapshot=structuredClone(active)
  reconcile(snapshot,now)
  command(snapshot,'pause',now)
  return streak([...history,snapshot],now,zone)
}
export const modes=['Home','Focus','Ambient'] as const
export type View=typeof modes[number]
export const renderers=['Digits','Flip','Bar','Gauge','Dot matrix','Pie'] as const
export type Renderer=typeof renderers[number]
export const palettes={
  Glacier:['#17394a','#d6fff6'], Ember:['#492e35','#ffd09f'], Heather:['#34304e','#edd9ff'],
  Moss:['#253c34','#d9f1ae'], Paper:['#e9debb','#252d35'], Ink:['#171c2a','#f4f7fb'],
  Lagoon:['#103b46','#8aefe3'], Blush:['#4b2c43','#ffcce0'], Cobalt:['#21305e','#d2eaff']
} as const
export const faces={
  Digital:['Space Mono',400],Bold:['DM Sans',700],Light:['DM Sans',300],
  Soft:['Nunito',400],Bubble:['Nunito',900],Minimal:['DM Sans',400],
  Serif:['Crimson Text',400],Condensed:['Barlow Condensed',400],Sporty:['Barlow Condensed',700],
  Wide:['Orbitron',400],Handwriting:['Caveat',400]
} as const
export const quotes={
  Motivational:['Make room for one clear thought.','Give the next small step your attention.'],
  Inspirational:['A quiet hour can change the shape of an idea.','Leave space for the question that follows.'],
  'Self-care':['Your pause belongs here, too.','Let the unfinished page wait while you breathe.'],
  Gratitude:['Notice the small thing that made beginning easier.','Keep a little light from this hour.']
}
export const catalog=[
  {id:'stillwater',name:'Stillwater Basin',category:'Scenic',url:'/stillwater.svg'},
  ...[['dusk','Dusk Wash','Gradients'],['slate','Blue Slate','Colors'],['ribbon','Folded Current','Abstract'],
  ['fern','Fern Valley','Nature'],['city','After Hours','Urban'],['loft','Window Seat','Interior'],
  ['aurora','Polar Drift','Animated']].map(([id,name,category])=>({id,name,category,url:'/assets/scenes/'+id+'.svg'}))
]
export type Scene={id:string,name:string,category:string,url:string}
export const sections=['Timer display','Clock & quotes','Scenes','Extras'] as const
export type Section=typeof sections[number]
export const defaultLook={
  renderer:'Digits' as Renderer, digits:true,progress:true,tally:'Pebbles',alert:'Bell',volume:0.35,
  face:'Digital' as keyof typeof faces,size:'Regular',palette:'Glacier' as keyof typeof palettes,
  format:'24-hour',seconds:false,flipClock:false,name:'',greeting:'Dynamic',quoteFocus:false,quoteGroup:'All',
  scene:{Home:'stillwater',Focus:'stillwater',Ambient:'stillwater'} as Record<View,string>,
  favorites:[] as string[],opacities:{} as Record<string,number>,animate:true,shuffle:false,category:'All',
  destination:'Last visited',last:sections[0] as Section,streak:false,wake:false,pipTask:true,notify:false
}
export type Look=typeof defaultLook
export function projectTimer(session:Session|null,config:Config,at:number){
  const limit=session?duration(session):config.mode==='Stopwatch'?Infinity:config.minutes.Focus*60000
  const used=session?elapsed(session,at):0
  return projectInterval(limit,used,session?current(session).phase:'Focus')
}
export function projectInterval(limit:number,used:number,phase:string){
  const up=!Number.isFinite(limit)
  const ms=up?used:Math.max(0,limit-used)
  const seconds=Math.max(0,up?Math.floor(ms/1000):Math.ceil(ms/1000))
  const text=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  return {text,phase,fraction:up?null:Math.min(1,used/limit)}
}
export type Projection=ReturnType<typeof projectTimer>
export function pickScene(category:string,previous:string,random=Math.random){
  const matches=catalog.filter(s=>category==='All'||s.category===category)
  const choices=matches.length>1?matches.filter(s=>s.id!==previous):matches
  return choices[Math.floor(random()*choices.length)]?.id??previous
}
export function quoteFor(group:string,day:number){
  const pool=quotes[group as keyof typeof quotes]??Object.values(quotes).flat()
  return pool[Math.abs(day)%pool.length]
}
export function clockText(date:Date,look:Look){
  return date.toLocaleTimeString(look.format==='12-hour'?'en-US':'en-GB',{
    hour:'2-digit',minute:'2-digit',second:look.seconds?'2-digit':undefined,
    hour12:look.format==='12-hour'
  })
}
