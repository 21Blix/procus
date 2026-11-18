import {describe,it,expect} from 'vitest'
import {attribute,command,preset,reconcile,start,type Session} from '../src/timer'
import {dayOf,empty,firstDay,project,score,series,type Ledger} from '../src/ledger'
import {completion,estimate,type Task} from '../src/tasks'
import {textCounts} from '../src/note-model'
const minute=60000, friday=Date.parse('2026-11-13T12:00:00Z'),day=86400000
const ledger=(sessions:Session[],asOf:number,zone='UTC'):Ledger=>({version:1,scoreVersion:1,asOf,zone,sessions,completions:[]})
function work(at:number,length:number,id:string){
  const s=start(preset('Stopwatch'),at,id,'UTC')
  command(s,'end',at+length)
  return s
}
describe('local work tools',()=>{
  it('rolls up only open leaves and excludes the parent estimate',()=>{
    const parent:Task={id:'p',parent:null,minutes:70,title:'Draft',emoji:'',color:'Slate',order:1,done:false}
    const a={...parent,id:'a',parent:'p',minutes:10},b={...a,id:'b',minutes:15}
    expect(estimate(parent,[parent,a,b])).toBe(25)
    expect(estimate(parent,[parent,{...a,done:true},b])).toBe(15)
  })
  it('preserves completion identity, timestamp and original session through undo and redo',()=>{
    const fact=completion(undefined,'a',true,friday,'session')
    const undone=completion(fact,'a',false,friday+day,null)
    const l=ledger([],friday+day*3)
    expect(project({...l,completions:[undone]}).size).toBe(0)
    const redo=completion(undone,'a',true,friday+2*day,null)
    expect(redo).toMatchObject({id:fact.id,at:friday,sessionId:'session'})
    expect(redo.changes.map(c=>c.active)).toEqual([true,false,true])
    expect(project({...l,completions:[redo,redo]}).get(dayOf(friday,'UTC'))?.tasks).toBe(1)
  })
  it('counts normalized words and emoji grapheme clusters without markup',()=>{
    expect(textCounts('Cafe\u0301 👨‍👩‍👧‍👦 🇮🇳','en')).toEqual({words:1,characters:8})
  })
  it('credits partial reset and stopwatch spans, omits pauses, and closes attribution on switch',()=>{
    const s=start(preset('Pomodoro'),friday,'tasks','UTC')
    attribute(s,'a',friday);attribute(s,'b',friday+2*minute)
    command(s,'pause',friday+3*minute);command(s,'resume',friday+10*minute)
    command(s,'reset',friday+11*minute);command(s,'end',friday+20*minute)
    expect(s.segments[0].spans.map(p=>[p.taskId,(p.to-p.from)/minute])).toEqual([['a',2],['b',1],['b',1]])
    const overlap=work(friday+2*minute,2*minute,'watch')
    const days=project(ledger([s,s,overlap],friday+day))
    expect([...days.values()]).toEqual([{focus:5*minute,rest:0,tasks:0,timers:0}])
  })
  it('splits at the saved zone midnight and counts a genuine completion once',()=>{
    const at=Date.parse('2026-11-13T18:29:00Z')
    const s=start({...preset('Countdown'),minutes:{Focus:2}},at,'night','Asia/Kolkata')
    reconcile(s,at+9*minute)
    const days=project(ledger([s,s],at+day,s.zone))
    expect([...days.values()].reduce((n,m)=>n+m.focus,0)).toBe(2*minute)
    expect(days.get(dayOf(at,s.zone))).toMatchObject({focus:minute,timers:0})
    expect(days.get(dayOf(at,s.zone)+1)).toMatchObject({focus:minute,timers:1})
  })
  it('grants weekend grace, counts an active weekend, then breaks on a missed weekday',()=>{
    const sessions=[0,2,3,5].map(n=>work(friday+n*day,minute,'d'+n))
    const days=project(ledger(sessions,friday+5*day+minute))
    const first=dayOf(friday,'UTC')
    expect(series(days,first,first+5).map(r=>r.streak)).toEqual([1,1,2,3,0,1])
  })
  it('derives a perfect v1 day and partial inputs from real ledger records',()=>{
    const sessions=Array.from({length:6},(_,i)=>work(friday+(i-6)*day,minute,'prior'+i))
    const s=start({...preset('Pomodoro'),minutes:{Focus:50,'Short break':10,'Long break':15},auto:true},friday,'score','UTC')
    reconcile(s,friday+60*minute);command(s,'end',friday+60*minute);sessions.push(s)
    const l=ledger(sessions,friday+60*minute)
    l.completions=['a','b','c'].map(id=>completion(undefined,id,true,friday,s.id))
    const today=dayOf(friday,l.zone),row=series(project(l),today,today)[0]
    expect(row.score).toEqual({total:100,parts:[50,20,20,10]})
    expect(score({...empty(),focus:25*minute,rest:minute,tasks:1},1).total).toBe(37)
    expect(score({...empty(),tasks:3},7).total).toBe(0)
  })
  it('period boundaries use calendar months and leap years',()=>{
    const end=dayOf(Date.parse('2024-03-31T12:00:00Z'),'UTC')
    expect(firstDay('Month',end,end-365)).toBe(end-30)
    expect(firstDay('Week',end,end-365)).toBe(end-6)
  })
})
