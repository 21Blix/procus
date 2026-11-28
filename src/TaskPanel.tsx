import {useState,type FormEvent} from 'react'
import {estimate,siblings,type Task} from './tasks'
import {taskAction} from './task-store'
import type {Workspace} from './local'
import {current,type Session} from './timer'
const colors=['Slate','Teal','Amber','Rose','Lavender']
type Props={tasks:Task[],w:Workspace,history:Session[],now:number,startETA:()=>void}
export default function Tasks({tasks,w,history,now,startETA}:Props){
  const [error,setError]=useState(''),[celebration,setCelebration]=useState(0)
  const [edit,setEdit]=useState<string|null>(null),[adding,setAdding]=useState<string|null>(null)
  async function run(action:Parameters<typeof taskAction>[0]){
    try{setError('');if(await taskAction(action))setCelebration(n=>n+1);return true}
    catch(e){setError(String(e));return false}
  }
  const roots=siblings(tasks,null),total=roots.reduce((n,t)=>n+estimate(t,tasks),0)
  const currentTask=tasks.find(t=>t.id===w.currentTask)
  const credit=new Map<string,number>()
  for(const s of w.active?[...history,w.active]:history){
    for(const seg of s.segments)if(seg.phase==='Focus')for(const span of seg.spans){
      if(span.taskId)credit.set(span.taskId,(credit.get(span.taskId)??0)+span.to-span.from)
    }
    if(s.anchor!==null&&s.taskId&&current(s).phase==='Focus')credit.set(s.taskId,(credit.get(s.taskId)??0)+Math.max(0,now-s.anchor))
  }
  function addForm(parent:string|null){
    return <form className="add-task" onSubmit={async e=>{e.preventDefault();const f=e.currentTarget
      if(await run({kind:'add',parent,title:String(new FormData(f).get('title'))})){f.reset();setAdding(null)}
    }}><input aria-label={parent?'New subtask':'New priority'} name="title" required placeholder={parent?'Subtask name':'What would you like to work on?'}/><button>Add</button></form>
  }
  async function save(e:FormEvent<HTMLFormElement>,task:Task){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    if(await run({kind:'edit',id:task.id,fields:{title:String(data.get('title')).trim(),minutes:Number(data.get('minutes')),color:String(data.get('color')),emoji:String(data.get('emoji'))}}))setEdit(null)
  }
  function list(parent:string|null){
    const group=siblings(tasks,parent)
    return <ul className="task-list">{group.map((t,index)=>{
      const children=siblings(tasks,t.id)
      return <li key={t.id} aria-label={t.title} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();e.stopPropagation();const id=e.dataTransfer.getData('application/x-procus-task');if(group.some(row=>row.id===id))void run({kind:'move',id,target:t.id})}}>
        <div className="task-head" draggable onDragStart={e=>{e.stopPropagation();e.dataTransfer.setData('application/x-procus-task',t.id)}}>
        <input type="checkbox" aria-label={'Complete '+t.title} checked={t.done} onChange={e=>run({kind:'check',id:t.id,done:e.target.checked})}/>
        <button className={'task-title '+t.color} onClick={()=>setEdit(t.id)}>{t.emoji} {t.done?<s>{t.title}</s>:t.title}</button>
        <span>{estimate(t,tasks)} min</span></div>
        <small>{w.currentTask===t.id?'Current priority · ':''}{children.length?children.filter(c=>c.done).length+'/'+children.length+' subtasks · ':''}{Math.floor((credit.get(t.id)??0)/1000)} s focused</small>
        {edit===t.id&&<form onSubmit={e=>save(e,t)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setEdit(null)}}}>
          <label>Title<input autoFocus name="title" required defaultValue={t.title}/></label>
          <label>Estimate (minutes)<input name="minutes" type="number" min="0" step="1" defaultValue={t.minutes}/></label>
          <label>Emoji<input name="emoji" defaultValue={t.emoji}/></label><label>Color<select name="color" defaultValue={t.color}>{colors.map(c=><option key={c}>{c}</option>)}</select></label>
          <div><button>Save</button> <button type="button" onClick={()=>setEdit(null)}>Cancel</button></div></form>}
        <details><summary>Actions for {t.title}</summary><div className="task-actions">
          <button disabled={t.done} onClick={()=>run({kind:'select',id:w.currentTask===t.id?null:t.id})}>{w.currentTask===t.id?'Clear current':'Make current'}</button>
          <button disabled={t.done} onClick={()=>setAdding(t.id)}>Add subtask</button>
          <button disabled={index===0} onClick={()=>run({kind:'move',id:t.id,target:group[index-1].id})}>Move up</button>
          <button disabled={index===group.length-1} onClick={()=>run({kind:'move',id:t.id,target:group[index+1].id})}>Move down</button>
          <button onClick={()=>run({kind:'duplicate',id:t.id})}>Duplicate</button>
          <button onClick={()=>{if(confirm('Delete '+t.title+' and its subtasks? Recorded activity is kept.'))void run({kind:'delete',id:t.id})}}>Delete</button>
        </div></details>
        {adding===t.id&&addForm(t.id)}{children.length>0&&list(t.id)}
      </li>
    })}</ul>
  }
  return <>{addForm(null)}
    {roots.length>0&&<p>{tasks.filter(t=>!t.done).length} open{total>0&&<> · <strong>{total} min estimated</strong> · Finish at {new Date(now+total*60000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</>}</p>}
    {currentTask&&!w.active&&<button className="primary" disabled={!estimate(currentTask,tasks)} onClick={startETA}>Start ETA · {estimate(currentTask,tasks)} min</button>}
    {list(null)}
    <details><summary>Task preferences</summary><label className="check"><input type="checkbox" checked={w.celebrate!==false} onChange={e=>run({kind:'celebrate',enabled:e.target.checked})}/>Celebrate the final task</label></details>
    {celebration>0&&<p key={celebration} role="status" className="celebration" onAnimationEnd={e=>{if(e.target===e.currentTarget)setCelebration(0)}}>All priorities complete
      <span aria-hidden="true" className="confetti">{Array.from({length:16},(_,i)=><i key={i} style={{left:(i*6+2)+'%',background:colorsForConfetti[i%4],animationDelay:(i%5)*60+'ms'}}/>)}</span></p>}
    {error&&<p role="alert">{error}</p>}
  </>
}
const colorsForConfetti=['#70e1ca','#ffd185','#ffadaf','#c9acff']
