import {memo,useEffect,useMemo,useRef,useState} from 'react'
import {dayOf,empty,firstDay,iso,periods,project,series,type Ledger,type Period} from './ledger'
import {focusDuration} from './focus-duration'
const hours=(ms:number)=>Number((ms/3600000).toFixed(4))
const minutes=(ms:number)=>Number((ms/60000).toFixed(3))
function Stats({ledger,open}:{ledger:Ledger,open:(id:string)=>void}){
  const [period,setPeriod]=useState<Period>('Today'),[year,setYear]=useState(false),[timers,setTimers]=useState(false)
  const today=dayOf(ledger.asOf,ledger.zone)
  const [picked,pick]=useState(today)
  const days=useMemo(()=>project(ledger),[ledger])
  const earliest=useMemo(()=>{
    let first=today
    for(const s of ledger.sessions)first=Math.min(first,dayOf(s.started,ledger.zone))
    for(const fact of ledger.completions)first=Math.min(first,dayOf(fact.at,ledger.zone))
    return first
  },[ledger,today])
  const first=firstDay(period,today,earliest),calendarStart=firstDay(year?'Year':'6 months',today,earliest)
  const all=useMemo(()=>series(days,Math.min(first,calendarStart),today),[days,first,calendarStart,today])
  const rows=all.filter(r=>r.date>=first),calendar=all.filter(r=>r.date>=calendarStart)
  const totals=rows.reduce((m,r)=>({focus:m.focus+r.focus,rest:m.rest+r.rest,tasks:m.tasks+r.tasks,timers:m.timers+r.timers}),empty())
  const activeDays=rows.filter(r=>r.focus>0)
  const hasActivity=rows.some(r=>r.tasks||r.focus||r.rest||r.timers)
  const sessions=ledger.sessions.filter(s=>dayOf(s.ended!,ledger.zone)>=first)
  const average=activeDays.length?Math.round(activeDays.reduce((s,r)=>s+r.score.total,0)/activeDays.length):0
  const max=Math.max(1,...rows.map(r=>minutes(r.focus)))
  const selected=calendar.find(r=>r.date===picked)??calendar.at(-1)!
  const grid=useRef<HTMLDivElement>(null)
  useEffect(()=>{const container=grid.current?.parentElement;if(container)container.scrollLeft=container.scrollWidth},[year])
  const unit=timers?'timers':'hours'
  const value=(r:typeof selected)=>timers?r.timers:hours(r.focus)
  function download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(ledger,null,2)],{type:'application/json'}))
    const a=document.createElement('a');a.href=url;a.download='procus-ledger-'+iso(today)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
  }
  return <div className="stats-panel">
    <section className="detail-card stats-summary">
      <div><h3>Focus time</h3><strong>{focusDuration(totals.focus)}</strong><p>{sessions.length} {sessions.length===1?'session':'sessions'} · {iso(first)} – {iso(today)}</p></div>
      <label>Reporting period<select value={period} onChange={e=>setPeriod(e.target.value as Period)}>{periods.map(p=><option key={p}>{p}</option>)}</select></label>
    </section>
    <p className="reporting-zone">Saved sessions and task completions · {ledger.zone}</p>
    {!ledger.sessions.length&&!ledger.completions.length?<p>Your first session will appear here.</p>:!hasActivity&&<p>No activity in this period.</p>}
    {hasActivity&&
    <dl className="metric-grid">{[
      ['Streak',rows.at(-1)!.streak+' current / '+Math.max(...rows.map(r=>r.streak))+' longest'],
      ['Score',average+' / 100'],['Completed tasks',totals.tasks],['Completed timers',totals.timers],['Break',focusDuration(totals.rest)]
    ].map(([label,v])=><div key={label}><dt>{label}</dt><dd>{v}</dd></div>)}</dl>}
    <details><summary>Score v1 and streak rules</summary><p>One day with positive focus adds one to the streak. Inactive weekends preserve it. A missed weekday breaks it when the day closes. Longest shows the largest streak reached in the selected period, including days carried in.</p>
    <p>Score averages daily rounded scores on focus days. Each daily contribution is capped at its weight. Targets are 50 focus minutes (50 points), three tasks (20), break minutes equal to 20% of focus with a one-minute minimum (20), and a seven-day streak (10). Days without focus score zero.</p>
    <table><caption>Daily score contributions</caption><thead><tr>{['Date','Focus','Tasks','Break','Streak','Score'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.date}><th>{iso(r.date)}</th>{r.score.parts.map((n,i)=><td key={i}>{Number(n.toFixed(1))}</td>)}<td>{r.score.total}</td></tr>)}</tbody></table></details>
    <section className="detail-card"><h3>Activity calendar</h3><div className="filters"><label>Calendar range<select value={year?'Year':'6 months'} onChange={e=>setYear(e.target.value==='Year')}><option>6 months</option><option>Year</option></select></label>
    <label>Calendar unit<select value={unit} onChange={e=>setTimers(e.target.value==='timers')}><option>hours</option><option>timers</option></select></label></div>
    <div className="heat-scroll"><div className="heatmap" ref={grid} aria-label="Activity by day" role="group">{calendar.map((r,i)=>{
      const v=value(r),bin=v===0?0:v<1?1:v<2?2:v<4?3:4
      return <button key={r.date} tabIndex={r.date===selected.date?0:-1} style={i===0?{gridRowStart:(new Date(iso(r.date)).getUTCDay()+6)%7+1}:undefined} className={'bin'+bin} aria-label={iso(r.date)+' '+v+' '+unit} aria-pressed={r.date===selected.date} onFocus={()=>pick(r.date)} onClick={()=>pick(r.date)} onKeyDown={e=>{
        const offsets:Record<string,number>={ArrowUp:-1,ArrowDown:1,ArrowLeft:-7,ArrowRight:7,Home:-i,End:calendar.length-i-1}
        if(e.key in offsets){e.preventDefault();const target=Math.max(0,Math.min(calendar.length-1,i+offsets[e.key]));(grid.current?.children[target] as HTMLButtonElement)?.focus()}
      }}/>
    })}</div></div>
    <p>Less → more · 0 / &lt;1 / 1–&lt;2 / 2–&lt;4 / 4+ {unit}</p><output>{iso(selected.date)} · {value(selected)} {unit}</output></section>
    <section className="detail-card"><h3>Focus trend</h3><figure><figcaption>Focus minutes by reporting date</figcaption><div className="plot"><span>{max} min</span><svg role="img" aria-label="Daily focus minutes, chronological from left to right" viewBox="0 0 500 100" preserveAspectRatio="none">{rows.map((r,i)=><rect key={r.date} x={500*i/rows.length} y={100-100*minutes(r.focus)/max} width={500/rows.length} height={100*minutes(r.focus)/max}><title>{iso(r.date)} · {minutes(r.focus)} min</title></rect>)}</svg><span>0 min</span></div><div className="axis"><span>{iso(first)}</span><span>{iso(today)}</span></div></figure>
    <details><summary>Trend data table</summary><table><thead><tr><th>Date</th><th>Focus minutes</th><th>Break minutes</th><th>Timers</th></tr></thead><tbody>{rows.map(r=><tr key={r.date}><th>{iso(r.date)}</th><td>{minutes(r.focus)}</td><td>{minutes(r.rest)}</td><td>{r.timers}</td></tr>)}</tbody></table></details>
    </section><section className="detail-card"><h3>Session history</h3>{sessions.length===0&&<p>No sessions in this period.</p>}{sessions.map(s=><button className="history-row" key={s.id} onClick={()=>open(s.id)}>{s.config.priority||s.config.mode}<small>{new Date(s.ended!).toLocaleString([], {timeZone:ledger.zone})}</small></button>)}
    <details><summary>Task completion history</summary><ul>{ledger.completions.flatMap(f=>f.changes.map((change,i)=>({...change,key:f.id+'/'+i,title:f.title??f.taskId}))).filter(e=>dayOf(e.at,ledger.zone)>=first).sort((a,b)=>b.at-a.at).map(e=><li key={e.key}>{e.title} · {e.active?'Checked':'Restored'} · {new Date(e.at).toLocaleString([],{timeZone:ledger.zone})}</li>)}</ul></details>
    </section><button onClick={download}>Export session ledger</button></div>
}
export default memo(Stats)
