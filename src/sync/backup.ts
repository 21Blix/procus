import type {Local} from '../local'
import {checkRecord,kinds,materialize,portable,type Kind,type Value} from './records'
export type Backup={format:'procus-private',version:1,created:string,coverage:string,records:{kind:Kind,key:string,data:Value}[],conflicts:unknown[]}
export function exportBackup(db:Local):Promise<Backup>{
  return db.transaction('r',db.tables,async()=>{
    const records:Backup['records']=[]
    for(const kind of kinds)for(const row of await db.table(kind).toArray()){
      records.push({kind,key:kind==='workspace'?row.key:row.id,data:portable(kind,row)})
    }
    return {format:'procus-private',version:1,created:new Date().toISOString(),coverage:'Local snapshot including downloaded history; other devices may have newer records.',records,conflicts:await db.conflicts.toArray()}
  })
}
export async function importBackup(db:Local,backup:Backup){
  if(backup?.format!=='procus-private'||backup.version!==1||!Array.isArray(backup.records)||!Array.isArray(backup.conflicts))throw Error('Unsupported backup')
  const seen=new Set()
  for(const row of backup.records){
    checkRecord(row.kind,row.key,row.data)
    const id=row.kind+'~'+row.key
    if(!row.data||seen.has(id))throw Error('Invalid or duplicate backup record')
    seen.add(id)
  }
  return db.transaction('rw',db.tables,async()=>{
    for(const copy of backup.conflicts){
      const c=copy as any
      if(!c?.edit||typeof c.id!=='string')throw Error('Invalid conflict copy')
      checkRecord(c.edit.kind,c.edit.key,c.edit.data)
      await db.conflicts.put(c)
    }
    for(const {kind,key,data} of backup.records){
      const table=db.table(kind),old=await table.get(key)
      if(old&&JSON.stringify(portable(kind,old))!==JSON.stringify(data)){
        await db.conflicts.add({id:crypto.randomUUID(),at:Date.now(),edit:{id:kind+'~'+key,kind,key,data:portable(kind,old),base:null}})
      }
      await table.put(materialize(kind,portable(kind,data)!,old))
    }
    return backup.records.length
  })
}
export function download(name:string,data:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  const link=document.createElement('a');link.href=url;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
