import {collection,doc,getDocsFromServer,limit,query,runTransaction,where} from 'firebase/firestore'
import {db,read} from '../local'
import {command,reconcile,type Session} from '../timer'
import {firebase} from './firebase'
type Transfer={id:string,session:Session}
export const handoffCounts={reads:0,writes:0,queries:0,transactions:0}
function account(){
  const {auth,cloud}=firebase()
  if(!db.uid||auth.currentUser?.uid!==db.uid)throw Error('Sign in again.')
  return collection(cloud,'users',db.uid,'handoffs')
}
export async function offerTimer(){
  const transfers=account()
  const item:Transfer=await db.transaction('rw',db.workspace,db.syncMeta,async()=>{
    const pending=await db.syncMeta.get('sending')
    if(pending)return pending.value
    const w=await read(),s=w.active
    if(!s)throw Error('Start a timer first.')
    const now=Date.now();reconcile(s,now)
    if(s.ended)throw Error('This session has already ended.')
    command(s,'pause',now);s.idle=null
    if(new TextEncoder().encode(JSON.stringify(s)).length>131072)throw Error('This timer exceeds the 128 KiB handoff limit. Continue it on this device.')
    const value={id:crypto.randomUUID(),session:s}
    await db.syncMeta.put({id:'sending',value})
    await db.workspace.put({...w,active:null,revision:w.revision+1})
    return value
  })
  const ref=doc(transfers,item.id)
  const created=await runTransaction(firebase().cloud,async tx=>{
    handoffCounts.transactions++;handoffCounts.reads++
    if((await tx.get(ref)).exists())return false
    tx.set(ref,{schemaVersion:1,state:'available',json:JSON.stringify(item.session),claim:''})
    return true
  })
  if(created)handoffCounts.writes++
  await db.syncMeta.delete('sending')
}
export async function receiveTimer(){
  const transfers=account()
  if((await read()).active)throw Error('End the current session before receiving another.')
  let pending=(await db.syncMeta.get('receiving'))?.value
  if(!pending){
    const available=await getDocsFromServer(query(transfers,where('state','==','available'),limit(1)))
    handoffCounts.queries++;handoffCounts.reads+=Math.max(1,available.size)
    if(available.empty)throw Error('No timer is waiting.')
    pending=await db.transaction('rw',db.syncMeta,async()=>{
      const existing=await db.syncMeta.get('receiving')
      if(existing)return existing.value
      const value={id:available.docs[0].id,claim:crypto.randomUUID()}
      await db.syncMeta.add({id:'receiving',value});return value
    })
  }
  const ref=doc(transfers,pending.id)
  const result=await runTransaction(firebase().cloud,async tx=>{
    handoffCounts.transactions++;handoffCounts.reads++
    const snap=await tx.get(ref),item=snap.data()
    if(!item||item.state!=='available'&&item.claim!==pending.claim)return null
    if(item.state==='available')tx.update(ref,{state:'claimed',claim:pending.claim})
    return {session:JSON.parse(item.json) as Session,written:item.state==='available'}
  })
  if(!result){await db.syncMeta.delete('receiving');throw Error('Another device received this timer.')}
  if(result.written)handoffCounts.writes++
  await db.transaction('rw',db.workspace,db.syncMeta,async()=>{
    // Another tab may already have installed this claim.
    if((await db.syncMeta.get('receiving'))?.value.claim!==pending.claim)return
    const w=await read()
    if(w.active)throw Error('End the current session and retry receipt.')
    await db.workspace.put({...w,active:result.session,revision:w.revision+1,recap:null})
    await db.syncMeta.delete('receiving')
  })
}
