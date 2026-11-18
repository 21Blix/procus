import Dexie,{type Table} from 'dexie'
import {clock,command,current,duration,elapsed,IDLE,preset,reconcile,start,type Clock,type Command,type Config,type Session} from './timer'
type Workspace={key:string,revision:number,active:Session|null, recap:string|null, config:Config, showQuote?:boolean}
class Local extends Dexie{
  workspace!:Table<Workspace,string>
  history!:Table<Session,string>
  constructor(){super('procus.guest');this.version(1).stores({workspace:'key',history:'id,ended'})}
}
export const db=new Local()
export const initial=():Workspace=>({key:'guest',revision:0,active:null,recap:null,config:preset('Pomodoro')})
export const read=async()=>await db.workspace.get('guest')??initial()
export type Intent=Command|'start'|'tick'|'done'|'activity'|'settings'|'quote'
export function due(s:Session,now:number){
  return (s.anchor!==null && elapsed(s,now)>=duration(s))||(s.idle!==null && now>=s.idle)
}
// Each command owns an exclusive writer slot. IndexedDB serializes overlapping
// readwrite transactions even on browsers without Web Locks.
export async function change(expected:number,intent:Intent,config?:Config,phase?:string,time:Clock=clock){
  const now=time.now()
  const commit=()=>db.transaction('rw',db.workspace,db.history,async()=>{
    const w=await read()
    if(w.revision!==expected)return
    if(w.active && due(w.active,now))reconcile(w.active,now)
    else if(intent==='tick')return
    else if(intent==='settings'){
      if(w.active||!config)return
      w.config=config
    }
    else if(intent==='quote')w.showQuote=w.showQuote===false
    else if(intent==='done')w.recap=null
    else if(intent==='start'&&!w.active){
      w.active=start(config??w.config,now)
      w.config=w.active.config
      w.recap=null
    }else if(w.active && intent==='activity'){
      if(w.active.idle===null)return
      w.active.idle=now+IDLE
    }else if(w.active && intent!=='start' && intent!=='activity'){
      if(intent==='phase'&&phase===current(w.active).phase)return
      command(w.active,intent,now,phase)
    }else return
    if(w.active?.ended!=null){
      await db.history.add(w.active)
      w.recap=w.active.id
      w.active=null
    }
    w.revision++
    await db.workspace.put(w)
  })
  return navigator.locks? navigator.locks.request('procus.guest.writer',commit):commit()
}
