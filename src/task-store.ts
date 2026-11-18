import {db,read} from './local'
import {attribute,reconcile} from './timer'
import {completion,siblings,type Task} from './tasks'
type Fields=Pick<Task,'title'|'minutes'|'emoji'|'color'>
type Action=
  | {kind:'add',parent:string|null,title:string}
  | {kind:'edit',id:string,fields:Partial<Fields>}
  | {kind:'duplicate'|'delete',id:string}
  | {kind:'select',id:string|null}
  | {kind:'check',id:string,done:boolean}
  | {kind:'move',id:string,target:string}
  | {kind:'celebrate',enabled:boolean}

export async function taskAction(action:Action,now=Date.now()){
  return db.transaction('rw',[db.tasks,db.completions,db.workspace,db.history],async()=>{
    const tasks=await db.tasks.toArray(),w=await read()
    w.zone??=Intl.DateTimeFormat().resolvedOptions().timeZone
    if(w.active){
      reconcile(w.active,now)
      if(w.active.ended!==null){await db.history.add(w.active);w.recap=w.active.id;w.active=null}
    }
    const nextOrder=(parent:string|null)=>(siblings(tasks,parent).at(-1)?.order??0)+1
    const find=(id:string)=>{const t=tasks.find(t=>t.id===id);if(!t)throw Error('This task was deleted in another tab.');return t}
    const select=(id:string|null)=>{
      w.currentTask=id
      if(w.active){attribute(w.active,id,now);w.active.config.priority=id?find(id).title:''}
    }
    let celebrate=false
    if(action.kind==='add'){
      if(!action.title.trim())throw Error('Enter a task title.')
      if(action.parent&&find(action.parent).done)throw Error('Restore the parent before adding a subtask.')
      await db.tasks.add({id:crypto.randomUUID(),parent:action.parent,order:nextOrder(action.parent),title:action.title.trim(),minutes:0,emoji:'',color:'Slate',done:false})
    }else if(action.kind==='celebrate')w.celebrate=action.enabled
    else if(action.kind==='select'){
      if(action.id&&find(action.id).done)throw Error('Choose an open task.')
      select(action.id)
    }else{
      const task=find(action.id)
      const subtree=(root:Task):Task[]=>[root,...siblings(tasks,root.id).flatMap(subtree)]
      if(action.kind==='edit'){
        const fields=action.fields
        if(fields.title!==undefined&&!fields.title.trim())throw Error('Enter a task title.')
        if(fields.minutes!==undefined&&(!Number.isSafeInteger(fields.minutes)||fields.minutes<0))throw Error('Enter a whole number of minutes.')
        await db.tasks.update(task.id,fields)
        if(w.active&&w.currentTask===task.id&&fields.title)w.active.config.priority=fields.title
      }else if(action.kind==='check'){
        if(task.done===action.done)return false
        if(action.done&&siblings(tasks,task.id).some(t=>!t.done))throw Error('Complete the subtasks first.')
        async function check(t:Task,done:boolean){
          const old=await db.completions.where('taskId').equals(t.id).first()
          const fact=completion(old,t.id,done,now,w.active?.id??null)
          fact.title??=t.title
          await db.completions.put(fact)
          await db.tasks.update(t.id,{done})
          if(fact.sessionId){
            const s=w.active?.id===fact.sessionId?w.active:await db.history.get(fact.sessionId)
            if(s){s.tasksChecked=s.tasksChecked.filter(id=>id!==fact.id);if(done)s.tasksChecked.push(fact.id)
              if(s!==w.active)await db.history.put(s)}
          }
          if(done&&w.currentTask===t.id)select(null)
          return !old
        }
        const first=await check(task,action.done)
        celebrate=first&&action.done&&w.celebrate!==false&&tasks.every(t=>t.id===task.id||t.done)
        if(!action.done){
          let parent=task.parent
          while(parent){const p=find(parent);if(p.done)await check(p,false);parent=p.parent}
        }
      }else if(action.kind==='delete'){
        const ids=subtree(task).map(t=>t.id)
        if(w.currentTask&&ids.includes(w.currentTask))select(null)
        await db.tasks.bulkDelete(ids)
      }else if(action.kind==='duplicate'){
        async function copy(t:Task,parent:string|null,order:number,title:string){
          const id=crypto.randomUUID()
          await db.tasks.add({...t,id,parent,order,title,done:false})
          for(const child of siblings(tasks,t.id))await copy(child,id,child.order,child.title)
        }
        if(task.parent&&find(task.parent).done)throw Error('Restore the parent before duplicating a subtask.')
        await copy(task,task.parent,nextOrder(task.parent),task.title+' (copy)')
      }else if(action.kind==='move'){
        const rows=siblings(tasks,task.parent)
        const from=rows.findIndex(t=>t.id===task.id),to=rows.findIndex(t=>t.id===action.target)
        if(to<0||to===from)return false
        rows.splice(from,1);rows.splice(to,0,task)
        const left=rows[to-1]?.order??rows[to+1].order-2
        const right=rows[to+1]?.order??left+2
        const order=(left+right)/2
        if(order>left&&order<right)await db.tasks.update(task.id,{order})
        else await db.tasks.bulkPut(rows.map((t,index)=>({...t,order:index+1})))
      }
    }
    w.revision++
    await db.workspace.put(w)
    return celebrate
  })
}
