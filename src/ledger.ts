import type {Session,Span} from './timer'
import type {Completion} from './tasks'
export type Ledger={version:1,scoreVersion:1,zone:string,asOf:number,sessions:Session[],completions:Completion[]}
export const DAY=86400000
export const iso=(day:number)=>new Date(day*DAY).toISOString().slice(0,10)
const formats=new Map<string,Intl.DateTimeFormat>()
export function dayOf(at:number,zone:string){
  let format=formats.get(zone)
  if(!format){format=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});formats.set(zone,format)}
  const parts=Object.fromEntries(format.formatToParts(at).map(p=>[p.type,p.value]))
  return Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day))/DAY
}
export const empty=()=>({focus:0,rest:0,tasks:0,timers:0})
export type Metrics=ReturnType<typeof empty>
export function score(m:Metrics,streak:number){
  const minutes=m.focus/60000
  const parts=minutes?[50*Math.min(minutes/50,1),20*Math.min(m.tasks/3,1),20*Math.min(m.rest/60000/Math.max(1,.2*minutes),1),10*Math.min(streak/7,1)]:[0,0,0,0]
  return {parts,total:Math.round(parts.reduce((sum,n)=>sum+n,0))}
}
export function project(ledger:Ledger){
  const days=new Map<number,Metrics>()
  const metrics=(day:number)=>{let m=days.get(day);if(!m){m=empty();days.set(day,m)}return m}
  const spans:{focus:Span[],rest:Span[]}={focus:[],rest:[]}
  const seen=new Set<string>()
  for(const s of ledger.sessions)for(const seg of s.segments){
    if(seen.has(seg.id))continue
    seen.add(seg.id)
    const work=seg.phase==='Focus'
    for(const p of seg.spans)if(p.to>p.from&&p.from<ledger.asOf)spans[work?'focus':'rest'].push({from:p.from,to:Math.min(p.to,ledger.asOf)})
    const end=seg.spans.at(-1)?.to
    if(work&&seg.completed&&end!==undefined&&end<=ledger.asOf)metrics(dayOf(end,ledger.zone)).timers++
  }
  for(const key of ['focus','rest'] as const){
    const merged:Span[]=[]
    for(const span of spans[key].sort((a,b)=>a.from-b.from)){
      const last=merged.at(-1)
      if(last&&last.to>=span.from)last.to=Math.max(last.to,span.to)
      else merged.push(span)
    }
    for(const span of merged){
      let from=span.from
      while(from<span.to){
        const day=dayOf(from,ledger.zone)
        let end=span.to
        if(dayOf(end-1,ledger.zone)!==day){
          // Find the next local date boundary, including DST and fractional offsets.
          let low=from+1,high=Math.min(end,from+2*DAY)
          while(low<high){const mid=Math.floor((low+high)/2);if(dayOf(mid,ledger.zone)===day)low=mid+1;else high=mid}
          end=low
        }
        metrics(day)[key]+=end-from
        from=end
      }
    }
  }
  const ids=new Set<string>()
  for(const e of ledger.completions){
    if(!ids.has(e.id)&&e.active&&e.at<=ledger.asOf)metrics(dayOf(e.at,ledger.zone)).tasks++
    ids.add(e.id)
  }
  return days
}
export function series(days:Map<number,Metrics>,first:number,last:number){
  const rows=[]
  let streak=0
  const beginning=Math.min(first,...days.keys())
  for(let date=beginning;date<=last;date++){
    const m=days.get(date)??empty()
    if(m.focus>0)streak++
    const weekday=new Date(date*DAY).getUTCDay()
    // Today's streak remains available until its reporting day has ended.
    if(!m.focus&&weekday!==0&&weekday!==6&&date!==last)streak=0
    if(date>=first)rows.push({date,...m,streak,score:score(m,streak)})
  }
  return rows
}
export const periods=['Today','Week','Month','3 months','6 months','Year','All time'] as const
export type Period=typeof periods[number]
export function firstDay(period:Period,today:number,earliest:number){
  if(period==='Today')return today
  if(period==='Week')return today-6
  if(period==='All time')return Math.min(earliest,today)
  const months={'Month':1,'3 months':3,'6 months':6,'Year':12}[period]
  const d=new Date(today*DAY),day=d.getUTCDate()
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months)
  const monthEnd=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
  d.setUTCDate(Math.min(day,monthEnd))
  return +d/DAY+1
}
