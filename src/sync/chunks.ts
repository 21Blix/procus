import {doc,getDocFromServer,runTransaction,type DocumentReference} from 'firebase/firestore'
import type {Local} from '../local'
import type {Edit,Value,Wire} from './records'
const encoder=new TextEncoder()
const bytes=16384
async function digest(text:string){
  const hash=await crypto.subtle.digest('SHA-256',encoder.encode(text))
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
}
// Group existing notebook blocks and ledger segments in stable groups. Long
// individual blocks are split at Unicode code points before storing the manifest.
function pieces(value:NonNullable<Value>,kind:string){
  let segments:string[]
  if(kind==='notes'||kind==='history'){
    const note=kind==='notes',items=note?value.content.content:value.segments
    const header=note?{...value,content:{...value.content,content:undefined}}:{...value,segments:undefined}
    segments=[JSON.stringify(header)]
    for(let i=0;i<items.length;i+=16)segments.push(JSON.stringify(items.slice(i,i+16)))
  }else segments=[JSON.stringify(value)]
  return segments.map(segment=>{
    if(encoder.encode(segment).length<=bytes)return [segment]
    const chunks:string[]=[]
    let piece='',size=0
    for(const char of segment){
      const cp=char.codePointAt(0)!,n=cp<128?1:cp<2048?2:cp<65536?3:4
      if(size+n>bytes){chunks.push(piece);size=0;piece=''}
      piece+=char;size+=n
    }
    chunks.push(piece);return chunks
  })
}
type Meter={dataReads:number,writes:number,transactions:number}
export async function pack(db:Local,root:DocumentReference,row:Edit,meter:Meter):Promise<Pick<Wire,'json'|'codec'>>{
  const json=JSON.stringify(row.data)
  if(!row.data||encoder.encode(json).length<=bytes)return {json}
  const unknown=new Map<string,string>(),groups:string[][]=[]
  for(const segment of pieces(row.data,row.kind)){
    const group:string[]=[]
    for(const piece of segment){
      const id=await digest(piece);group.push(id)
      if(!await db.syncMeta.get('chunk/'+id))unknown.set(id,piece)
    }
    groups.push(group)
  }
  const entries=[...unknown]
  for(let i=0;i<entries.length;i+=16){
    const page=entries.slice(i,i+16)
    const written=await runTransaction(root.firestore,async tx=>{
      meter.transactions++;meter.dataReads+=page.length
      const refs=page.map(([id])=>doc(root,'chunks',id))
      const old=await Promise.all(refs.map(ref=>tx.get(ref)))
      let writes=0
      for(let n=0;n<page.length;n++)if(!old[n].exists()){
        tx.set(refs[n],{schemaVersion:1,text:page[n][1]});writes++
      }
      return writes
    })
    meter.writes+=written
    await db.syncMeta.bulkPut(page.map(([id,value])=>({id:'chunk/'+id,value})))
  }
  return {json:JSON.stringify(groups),codec:'chunks-v1'}
}
export async function unpack(db:Local,root:DocumentReference,wire:Wire,meter:Meter):Promise<Value>{
  if(!wire.codec)return JSON.parse(wire.json)
  if(wire.codec!=='chunks-v1')throw Error('Unsupported record encoding')
  const groups:unknown=JSON.parse(wire.json)
  if(!Array.isArray(groups)||!groups.length)throw Error('Invalid chunk manifest')
  const decoded:any[]=[]
  for(const group of groups){
    if(!Array.isArray(group)||!group.length)throw Error('Invalid chunk list')
    let segment=''
    for(const id of group){
      if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid chunk identifier')
      let piece=(await db.syncMeta.get('chunk/'+id))?.value
      if(piece===undefined){
        meter.dataReads++
        piece=(await getDocFromServer(doc(root,'chunks',id))).data()?.text
        if(typeof piece!=='string'||await digest(piece)!==id)throw Error('Incomplete private record')
        await db.syncMeta.put({id:'chunk/'+id,value:piece})
      }
      segment+=piece
    }
    decoded.push(JSON.parse(segment))
  }
  const [header,...pages]=decoded
  if(wire.kind==='notes')header.content.content=pages.flat()
  if(wire.kind==='history')header.segments=pages.flat()
  return header
}
