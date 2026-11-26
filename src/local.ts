import Dexie,{type Table} from 'dexie'
import {workspaceName} from './sync/config'
import {estimate,type Task,type Completion} from './tasks'
import type {Note} from './note-model'
import type {Look} from './appearance'
import type {AudioSettings} from './sound'
import {journal,type Edit} from './sync/records'
import type {LocalScene,MediaFile} from './appearance-store'
import {clock,command,current,duration,elapsed,IDLE,preset,reconcile,start,type Clock,type Command,type Config,type Session} from './timer'
export type Workspace={key:string,revision:number,active:Session|null, recap:string|null, config:Config, studyGoalMinutes?:number, showQuote?:boolean,currentTask?:string|null,zone?:string,celebrate?:boolean}
export class Local extends Dexie{
  workspace!:Table<Workspace,string>
  history!:Table<Session,string>
  tasks!:Table<Task,string>
  completions!:Table<Completion,string>
  notes!:Table<Note,string>
  look!:Table<{id:string,value:Look},string>
  scenes!:Table<LocalScene,string>
  media!:Table<MediaFile,string>
  alerts!:Table<{id:string},string>
  audio!:Table<{id:string,value:AudioSettings},string>
  outbox!:Table<Edit,string>
  syncMeta!:Table<{id:string,value:any},string>
  conflicts!:Table<{id:string,edit:Edit,at:number},string>
  constructor(readonly uid:string|null=null){
    super(uid?workspaceName(uid):'procus.guest')
    this.version(1).stores({workspace:'key',history:'id,ended'})
    this.version(2).stores({tasks:'id,parent',completions:'id,&taskId',notes:'id'}).upgrade(async tx=>{
      const w:Workspace|undefined=await tx.table('workspace').get('guest')
      if(w){
        const last:Session|undefined=await tx.table('history').orderBy('ended').last()
        w.zone=w.active?.zone??last?.zone??Intl.DateTimeFormat().resolvedOptions().timeZone
        await tx.table('workspace').put(w)
      }
    })
    this.version(3).stores({look:'id',scenes:'id',media:'id',alerts:'id'})
    this.version(4).stores({audio:'id'})
    this.version(5).stores({outbox:'id',syncMeta:'id',conflicts:'id'})
    if(uid)this.use({stack:'dbcore',name:'durable-outbox',level:10,create:journal})
  }
}
export let db=new Local()
// Called only before the React workspace mounts. Identity transitions reload
// the document so old subscriptions, blob URLs and audio cannot cross accounts.
export function openAccount(uid:string){db.close();db=new Local(uid)}
export const initial=():Workspace=>({key:'guest',revision:0,active:null,recap:null,config:preset('Pomodoro')})
export const read=async()=>await db.workspace.get('guest')??initial()
export function saveTimerSettings(config:Config,studyGoalMinutes?:number){
  return db.transaction('rw',db.workspace,async()=>{
    const w=await read()
    await db.workspace.put({...w,revision:w.revision+1,config,studyGoalMinutes})
  })
}
export type Intent=Command|'start'|'tick'|'done'|'activity'|'quote'
export function due(s:Session,now:number){
  return (s.anchor!==null && elapsed(s,now)>=duration(s))||(s.idle!==null && now>=s.idle)
}
// Each command owns an exclusive writer slot. IndexedDB serializes overlapping
// readwrite transactions even on browsers without Web Locks.
export async function change(expected:number,intent:Intent,config?:Config,phase?:string,time:Clock=clock){
  const now=time.now()
  const commit=()=>db.transaction('rw',db.workspace,db.history,db.tasks,async()=>{
    const w=await read()
    if(w.revision!==expected)return
    if(w.active && due(w.active,now))reconcile(w.active,now)
    else if(intent==='tick')return
    else if(intent==='quote')w.showQuote=w.showQuote===false
    else if(intent==='done')w.recap=null
    else if(intent==='start'&&!w.active){
      let selected=config??w.config
      const task=w.currentTask?await db.tasks.get(w.currentTask):null
      if(selected.mode==='ETA'){
        const minutes=task?estimate(task,await db.tasks.toArray()):0
        if(!minutes)throw Error('Choose an open priority with an estimate.')
        selected={...preset('ETA'),minutes:{Focus:minutes},priority:task!.title}
      }
      w.zone??=Intl.DateTimeFormat().resolvedOptions().timeZone
      w.active=start(selected,now,crypto.randomUUID(),w.zone)
      w.active.taskId=task?.id??null
      if(task)w.active.config.priority=task.title
      if(selected.mode!=='ETA')w.config=selected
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
  return navigator.locks? navigator.locks.request(db.name+'.writer',commit):commit()
}
