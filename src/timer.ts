export const defaults = {
  ETA: {Focus:25},
  Pomodoro: {Focus:25, 'Short break':5, 'Long break':15},
  Countdown: {Focus:25},
  Stopwatch: {},
  Animedoro: {Focus:40, Watch:20},
  '52/17': {Focus:52, Break:17}
}
export type Mode = keyof typeof defaults
export type Config = {mode:Mode, minutes:Record<string,number>, auto:boolean, priority:string}
export const preset = (mode:Mode):Config => ({mode, minutes:{...defaults[mode]}, auto:false, priority:''})
export type Span = {from:number,to:number,taskId?:string|null}
export type Segment = {id:string,phase:string,spans:Span[],completed:boolean}
export type Session = {id:string, config:Config, zone:string, started:number, ended:number|null, segments:Segment[], anchor:number|null, idle:number|null, tasksChecked:string[],taskId?:string|null}
export type Clock = {now:()=>number}
export const clock:Clock = {now:()=>Date.now()}
export const IDLE = 20*60_000
export const phases = (config:Config) => config.mode==='Stopwatch'?['Focus']:Object.keys(defaults[config.mode])
export const current = (s:Session) => s.segments[s.segments.length-1]
const spanTime = (seg:Segment) => seg.spans.reduce((sum, p)=>sum+p.to-p.from,0)
export const elapsed = (s:Session, now:number) => spanTime(current(s))+(s.anchor===null?0:Math.max(0,now-s.anchor))
export const duration = (s:Session) => s.config.mode==='Stopwatch'?Infinity:s.config.minutes[current(s).phase]*60_000
export const remaining = (s:Session, now:number) => Math.max(0,duration(s)-elapsed(s,now))
function append(s:Session,phase:string) {
  s.segments.push({id:s.id+'/'+s.segments.length,phase,spans:[],completed:false})
}
export function start(config:Config, now:number, id=crypto.randomUUID() as string, zone=Intl.DateTimeFormat().resolvedOptions().timeZone):Session {
  for(const phase of Object.keys(defaults[config.mode])) {
    const n=config.minutes[phase]
    if(!Number.isSafeInteger(n)||n<1||(config.mode!=='ETA'&&n>1440)) throw Error('Choose a valid duration in whole minutes.')
  }
  const s:Session={id,config:structuredClone(config),zone,started:now,ended:null,segments:[],anchor:now,idle:null,tasksChecked:[]}
  append(s,'Focus')
  return s
}
function close(s:Session,now:number) {
  if(s.anchor!==null && now>s.anchor) current(s).spans.push({from:s.anchor,to:now,taskId:current(s).phase==='Focus'?s.taskId:null})
  s.anchor=null
}
export function attribute(s:Session,id:string|null,now:number){
  if(s.taskId===id)return
  if(s.anchor!==null){close(s,now);s.anchor=now}
  s.taskId=id
}
function nextPhase(s:Session) {
  if(current(s).phase!=='Focus') return 'Focus'
  if(s.config.mode==='Pomodoro'){
    const count=s.segments.filter(x=>x.completed&&x.phase==='Focus').length
    return count>0&&count%4===0?'Long break':'Short break'
  }
  return phases(s.config)[1]??'Focus'
}
// Mutate only a transaction-owned snapshot. Time advances at exact boundaries.
export function reconcile(s:Session, now:number) {
  while(s.ended===null && s.anchor!==null && remaining(s,now)===0){
    const boundary=s.anchor+duration(s)-spanTime(current(s))
    close(s,boundary)
    current(s).completed=true
    if((s.config.mode==='Countdown'&&!s.config.auto)||s.config.mode==='ETA'){s.ended=boundary;return}
    append(s,nextPhase(s))
    if(s.config.auto) s.anchor=boundary
    else s.idle=boundary+IDLE
  }
  if(s.ended===null && s.idle!==null && now>=s.idle){s.ended=s.idle;s.idle=null}
}
export type Command = 'pause'|'resume'|'skip'|'reset'|'end'|'phase'
export function command(s:Session, action:Command, now:number, phase?:string){
  if(s.ended!==null)return
  if(action==='pause'){close(s,now);return}
  if(action==='resume'){if(s.anchor===null){s.anchor=now;s.idle=null}return}
  if(action==='phase'&&(!phase||!phases(s.config).includes(phase)))throw Error('Unknown phase')
  close(s,now)
  if(action==='end'){s.ended=now;s.idle=null;return}
  const next=action==='reset'?current(s).phase:action==='phase'?phase!:nextPhase(s)
  append(s,next)
  s.idle=now+IDLE
}
export function totals(s:Session){
  let work=0, rest=0, completed=0
  for(const seg of s.segments){
    if(seg.phase==='Focus'){work+=spanTime(seg);completed+=Number(seg.completed)}
    else rest+=spanTime(seg)
  }
  return {work,rest,completed,tasks:s.tasksChecked.length}
}
export function streak(history:Session[], asOf:number, zone:string){
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
  const ordinal=(time:number)=>{
    const parts=Object.fromEntries(formatter.formatToParts(time).map(x=>[x.type,x.value]))
    return Date.UTC(+parts.year,+parts.month-1,+parts.day)/86400000
  }
  const days=new Set<number>()
  for(const s of history)for(const seg of s.segments)if(seg.phase==='Focus')for(const {from,to} of seg.spans){
    if(from>=asOf||to<=from)continue
    for(let day=ordinal(from);day<=ordinal(Math.min(to,asOf)-1);day++)days.add(day)
  }
  let count=0, day=ordinal(asOf)
  if(!days.has(day))day--
  while(days.size){
    if(days.has(day))count++
    else if(![0,6].includes(new Date(day*86400000).getUTCDay()))break
    day--
  }
  return count
}
