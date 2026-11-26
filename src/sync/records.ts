import Dexie,{type DBCore,type DBCoreMutateRequest} from 'dexie'
import {defaults} from '../timer'
import {providerLink} from '../providers'
export const kinds=['workspace','look','audio','notes','tasks','history','completions'] as const
export type Kind=typeof kinds[number]
export type Value=Record<string,any>|null
export type Edit={id:string,kind:Kind,key:string,base:Value,data:Value}
export type Wire={kind:Kind,key:string,schemaVersion:1,revision:number,deleted:boolean,json:string,codec?:'chunks-v1'}
export const same=(a:unknown,b:unknown):boolean=>{
  if(a===b)return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false
  const left=Object.entries(a),right=Object.entries(b)
  return left.length===right.length&&left.every(([k,v])=>Object.hasOwn(b,k)&&same(v,(b as Record<string,unknown>)[k]))
}
export const recordId=(kind:Kind,key:string)=>kind+'~'+key
export function portable(kind:Kind,row:Value):Value{
  if(!row)return null
  const clean=JSON.parse(JSON.stringify(row))
  if(kind==='workspace')for(const k of ['active','recap','revision'])delete clean[k]
  if(kind==='look')for(const k of ['notify','wake','last'])delete clean.value[k]
  return clean
}
export function materialize(kind:Kind,value:NonNullable<Value>,old:Value){
  if(kind==='workspace')return {...value,active:old?.active??null,recap:old?.recap??null,revision:(old?.revision??0)+1}
  if(kind==='look')return {...value,value:{...old?.value,...value.value}}
  return value
}
export function checkRecord(kind:Kind,key:string,value:Value){
  if(!kinds.includes(kind)||typeof key!=='string'||!key||key.includes('/')||key.length>500)throw Error('Invalid record key')
  if(['workspace','audio','look'].includes(kind)&&key!=='guest')throw Error('Invalid preferences key')
  if(value===null)return
  if(!value||typeof value!=='object'||(kind==='workspace'?value.key:value.id)!==key)throw Error('Record key mismatch')
  if(kind==='tasks'&&(typeof value.title!=='string'||!Number.isFinite(value.order)||!Number.isSafeInteger(value.minutes)||typeof value.done!=='boolean'))throw Error('Invalid priority')
  if(kind==='notes'&&(value.content?.type!=='doc'||!Array.isArray(value.content.content)||!Number.isInteger(value.revision)))throw Error('Invalid notebook')
  if(kind==='history'&&(!Array.isArray(value.segments)||!Array.isArray(value.tasksChecked)||!Number.isFinite(value.ended)))throw Error('Invalid finalized session')
  if(kind==='completions'&&(!Array.isArray(value.changes)||typeof value.taskId!=='string'))throw Error('Invalid completion')
  if((kind==='workspace'||kind==='history')&&(!Object.hasOwn(defaults,value.config?.mode)||!value.config.minutes||typeof value.config.priority!=='string'))throw Error('Invalid timer configuration')
  if(kind==='audio'&&(!value.value?.levels||!Array.isArray(value.value.favorites)||value.value.favorites.some((s:string)=>!providerLink(s))))throw Error('Invalid audio preferences')
  if(kind==='look'&&(!value.value?.scene||!Array.isArray(value.value.favorites)))throw Error('Invalid appearance')
}
// DBCore expands the native transaction before the first write. Every app
// entry point (including bulk edits and import) journals in that same commit.
export function journal(core:DBCore):DBCore{
  return {...core,transaction(stores,mode,options){
    return core.transaction(mode==='readwrite'&&stores.some(s=>kinds.includes(s as Kind))?[...new Set([...stores,'outbox'])]:stores,mode,options)
  },table(name){
    const table=core.table(name),kind=name as Kind
    if(!kinds.includes(kind))return table
    return {...table,async mutate(req:DBCoreMutateRequest){
      if((Dexie.currentTransaction as any)?.fromCloud)return table.mutate(req)
      if(req.type==='deleteRange')throw Error('Remove private records by key')
      const keys=req.type==='delete'?req.keys:req.values.map(v=>kind==='workspace'?v.key:v.id)
      const before=await table.getMany({trans:req.trans,keys:keys as string[]})
      const result=await table.mutate(req)
      const out=core.table('outbox'),edits:Edit[]=[]
      const ids=keys.map(k=>recordId(kind,String(k)))
      const existing=await out.getMany({trans:req.trans,keys:ids})
      keys.forEach((k,i)=>{
        if(i in result.failures)return
        const data=portable(kind,req.type==='delete'?null:req.values[i]),old=portable(kind,before[i])
        if(!same(data,old))edits.push({id:ids[i],kind,key:String(k),data,base:existing[i]?existing[i].base:old})
      })
      if(edits.length){
        const saved=await out.mutate({trans:req.trans,type:'put',values:edits})
        if(saved.numFailures){req.trans.abort();throw Error('Could not queue local changes')}
      }
      return result
    }}
  }}
}
export function merge(base:Value,local:Value,remote:Value){
  let conflict=false
  function field(b:any,l:any,r:any):any{
    if(same(l,b)||same(l,r))return r
    if(same(r,b))return l
    if(l&&r&&typeof l==='object'&&typeof r==='object'&&!Array.isArray(l)&&!Array.isArray(r)){
      return Object.fromEntries([...new Set([...Object.keys(l),...Object.keys(r)])].map(k=>[k,field(b?.[k],l[k],r[k])]).filter(([,v])=>v!==undefined))
    }
    conflict=true
    return r
  }
  // A remote tombstone always wins over a stale local update.
  if(!remote||!local)return {value:null,conflict:!same(remote,local)&&!same(local,base)&&!same(remote,base)}
  const value=field(base,local,remote)
  return {value,conflict}
}
