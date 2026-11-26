import Dexie from 'dexie'
import {collection,doc,documentId,getDocsFromServer,limit,onSnapshot,orderBy,query,runTransaction,startAfter,where,type DocumentData,type QueryConstraint} from 'firebase/firestore'
import type {Local} from '../local'
import {firebase} from './firebase'
import {pack,unpack} from './chunks'
import {checkRecord,materialize,merge,recordId,same,type Edit,type Wire} from './records'

type Batch={writer:string,seq:number,base:number,rows:Edit[]}
type Head={revision:number,erasing?:boolean}
type Cursor={target:number,revision:number,id:string}
export class PersonalSync{
  readonly counts={headReads:0,receiptReads:0,dataReads:0,queries:0,writes:0,deletes:0,attaches:0,transactions:0}
  status='Waiting for sync leader'
  leader=false
  // Optional test faults are installed by the loopback test harness only.
  afterCommit?:()=>void
  afterPage?:()=>void
  beforeFlush?:()=>void
  readonly uid:string
  private head:Head|null=null
  private busy:Promise<void>|null=null
  private paused=false
  private unlisten?:()=>void
  private controller=new AbortController()
  private wake?:()=>void
  private timer?:ReturnType<typeof setInterval>
  private lastFlush=Date.now()
  private channel:BroadcastChannel
  private readonly tab=crypto.randomUUID()
  constructor(readonly db:Local){
    if(!db.uid)throw Error('A verified account is required')
    this.uid=db.uid
    this.channel=new BroadcastChannel(db.name+'.sync')
    this.channel.onmessage=e=>{if(e.data==='retry'&&this.leader)void this.retry();else if(e.data==='status'&&this.leader)this.state(this.status);else if(typeof e.data?.status==='string'&&!this.leader)this.status=e.data.status}
    this.channel.postMessage('status')
  }
  private state(text:string){this.status=text;this.channel.postMessage({status:text})}
  private get base(){return doc(firebase().cloud,'users',this.uid)}
  private meta=async<T,>(key:string,fallback:T):Promise<T>=>(await this.db.syncMeta.get(key))?.value??fallback
  private put=(id:string,value:unknown)=>this.db.syncMeta.put({id,value})
  private assertUser(){
    if(this.controller.signal.aborted||firebase().auth.currentUser?.uid!==this.uid)throw Error('Sync stopped')
  }
  private async checkLease(){
    this.assertUser()
    if(navigator.locks)return
    const lease=await this.meta('lease',{tab:'',until:0})
    if(lease.tab!==this.tab||lease.until<=Date.now()){
      this.wake?.()
      throw Error('Waiting for sync leader')
    }
  }
  async start(){
    const signal=this.controller.signal
    // Web Locks release automatically when the tab closes. Hidden tabs yield
    // after a short grace period, allowing a visible tab to take the listener.
    const lead=async()=>{
        if(signal.aborted||document.hidden||!navigator.onLine)return
        this.leader=true;this.head=null;this.paused=false
        this.listen()
        await new Promise<void>(resolve=>{this.wake=resolve})
        this.unlisten?.();this.unlisten=undefined
        await this.busy
        this.leader=false;this.head=null;this.wake=undefined
    }
    const lease=()=>this.db.transaction('rw',this.db.syncMeta,async()=>{
      const old=await this.meta('lease',{tab:'',until:0})
      if(old.tab!==this.tab&&old.until>Date.now())return false
      await this.put('lease',{tab:this.tab,until:Date.now()+8000});return true
    })
    let electing=false
    const elect=async()=>{
      if(electing)return
      electing=true
      try{
        if(navigator.locks)await navigator.locks.request(this.db.name+'.leader',{ifAvailable:true},async lock=>{if(lock)await lead()})
        else if(await lease()){
          const renew=setInterval(()=>{void lease().then(ok=>{if(!ok)this.wake?.()}).catch(()=>this.wake?.())},2000)
          try{await lead()}finally{clearInterval(renew)}
        }
      }finally{electing=false}
    }
    let hiddenAt=0
    const tick=()=>{
      if(this.leader){
        if(document.hidden)hiddenAt||=Date.now();else hiddenAt=0
        if(!navigator.onLine||hiddenAt&&Date.now()-hiddenAt>5000){this.wake?.();return}
        if(!this.paused&&this.head)void this.pump(false)
      }else if(!document.hidden&&navigator.onLine)void elect().catch(e=>this.state(String(e)))
      if(!navigator.onLine)this.status='Offline · edits queued on this device'
    }
    tick();this.timer=setInterval(tick,1500)
  }
  private listen(){
    this.assertUser()
    this.counts.attaches++
    this.unlisten=onSnapshot(doc(this.base,'sync/head'),{includeMetadataChanges:true},snap=>{
      if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return
      this.counts.headReads++
      this.head=(snap.data() as Head)??{revision:0}
      if(!this.paused)void this.pump(false)
    },e=>{this.head=null;this.fail(e)})
  }
  private fail(e:any){
    if(this.controller.signal.aborted)return
    this.paused=true
    this.state(e.code==='resource-exhausted'?'Quota limited · edits queued. Retry later.':e.code==='permission-denied'?'Permission denied · edits queued':String(e.message??e))
  }
  async stop(){
    if(this.controller.signal.aborted)return
    this.controller.abort();clearInterval(this.timer);this.unlisten?.();this.wake?.()
    await this.busy;this.channel.close()
  }
  async retry(){
    if(!this.leader){this.channel.postMessage('retry');return}
    this.paused=false
    if(!this.head){this.unlisten?.();this.listen();return}
    await this.busy
    await this.pump(true)
  }
  private pump(force:boolean){
    if(this.busy)return this.busy
    this.busy=this.work(force).catch(e=>this.fail(e)).finally(()=>{this.busy=null})
    return this.busy
  }
  private async work(force:boolean){
    this.assertUser()
    if(!this.head||!navigator.onLine)return
    if(this.head.erasing){this.paused=true;this.state('Erasure in progress · resume from Account');return}
    // A possibly accepted batch must be resolved before rebasing any local edit.
    let batch=await this.meta<Batch|null>('batch',null)
    if(batch)await this.flush(batch)
    let applied=await this.meta('applied',0)
    if(this.head.revision>applied){await this.pull(applied,this.head.revision);applied=await this.meta('applied',0)}
    const rows=await this.db.outbox.limit(16).toArray()
    if(!rows.length){
      if(this.status!=='Synced'){await this.put('confirmedAt',Date.now());this.state('Synced')}
      return
    }
    const interval=rows.some(r=>r.kind==='notes')?60000:10000
    if(!force&&Date.now()-this.lastFlush<interval){if(this.status!=='Sync pending')this.state('Sync pending');return}
    this.lastFlush=Date.now()
    this.assertUser()
    batch=await this.db.transaction('rw',this.db.syncMeta,this.db.outbox,async()=>{
      await this.checkLease()
      const existing=await this.meta<Batch|null>('batch',null)
      if(existing)return existing
      const writer=await this.meta('writer',crypto.randomUUID())
      await this.put('writer',writer)
      const current={writer,seq:1+await this.meta('seq',0),base:applied,rows:await this.db.outbox.limit(16).toArray()}
      if(current.rows.length)await this.put('batch',current)
      return current
    })
    if(batch.rows.length)await this.flush(batch)
    if(await this.db.outbox.count())this.state('Sync pending')
    else{await this.put('confirmedAt',Date.now());this.state('Synced')}
  }
  private async flush(batch:Batch){
    await this.checkLease()
    this.beforeFlush?.()
    const records=await Promise.all(batch.rows.map(async row=>{
      checkRecord(row.kind,row.key,row.data)
      return {...await pack(this.db,this.base,row,this.counts),kind:row.kind,key:row.key,schemaVersion:1,deleted:row.data===null}
    }))
    const headRef=doc(this.base,'sync/head'),receipt=doc(this.base,'receipts',batch.writer)
    const outcome=await runTransaction(firebase().cloud,async tx=>{
      this.assertUser()
      this.counts.transactions++;this.counts.headReads++;this.counts.receiptReads++
      const [h,r]=await Promise.all([tx.get(headRef),tx.get(receipt)])
      const rev=h.data()?.revision??0
      if(h.data()?.erasing)throw Error('Erasure in progress')
      if(r.data()?.sequence===batch.seq)return {accepted:r.data()!.revision,rev,writes:0}
      if(rev!==batch.base)return {accepted:0,rev,writes:0}
      for(const record of records)tx.set(doc(this.base,'data',recordId(record.kind,record.key)),{...record,revision:rev+1})
      tx.set(headRef,{revision:rev+1,erasing:false,writer:batch.writer,sequence:batch.seq})
      tx.set(receipt,{revision:rev+1,sequence:batch.seq})
      return {accepted:rev+1,rev:rev+1,writes:batch.rows.length+2}
    })
    this.counts.writes+=outcome.writes
    this.afterCommit?.()
    this.head={...this.head,revision:Math.max(outcome.rev,this.head?.revision??0)}
    await this.db.transaction('rw',this.db.syncMeta,this.db.outbox,async()=>{
      await this.checkLease()
      const current=await this.meta<Batch|null>('batch',null)
      if(!current||current.writer!==batch.writer||current.seq!==batch.seq||current.base!==batch.base)return
      if(outcome.accepted){
        for(const sent of batch.rows){
          const pending=await this.db.outbox.get(sent.id)
          if(!pending)continue
          if(same(pending.data,sent.data))await this.db.outbox.delete(sent.id)
          else await this.db.outbox.put({...pending,base:sent.data})
        }
        await this.put('seq',batch.seq);await this.put('applied',outcome.accepted)
      }
      await this.db.syncMeta.delete('batch')
    })
  }
  private async pull(applied:number,target:number){
    const saved=await this.meta<Cursor|null>('cursor',null)
    if(saved)target=saved.target
    let cursor=saved
    while(true){
      this.assertUser();this.state('Hydrating revision '+target)
      const constraints:QueryConstraint[]=[where('revision','>',applied),where('revision','<=',target),orderBy('revision'),orderBy(documentId())]
      if(cursor)constraints.push(startAfter(cursor.revision,cursor.id))
      this.counts.queries++
      const page=await getDocsFromServer(query(collection(this.base,'data'),...constraints,limit(128)))
      this.counts.dataReads+=Math.max(1,page.size)
      const values=await Promise.all(page.docs.map(s=>unpack(this.db,this.base,s.data() as Wire,this.counts)))
      this.assertUser()
      await this.db.transaction('rw',this.db.tables,async()=>{
        await this.checkLease()
        ;(Dexie.currentTransaction as any).fromCloud=true
        for(const [i,snap] of page.docs.entries())await this.apply(snap.id,snap.data(),values[i])
        if(page.size<128){await this.put('applied',target);await this.db.syncMeta.delete('cursor')}
        else{
          const last=page.docs.at(-1)!
          cursor={target,revision:last.data().revision,id:last.id};await this.put('cursor',cursor)
        }
      })
      this.afterPage?.()
      if(page.size<128)return
    }
  }
  private async apply(id:string,wire:DocumentData,remote:Edit['data']){
    if(wire.schemaVersion!==1||id!==recordId(wire.kind,wire.key))throw Error('Unsupported private record')
    checkRecord(wire.kind,wire.key,remote)
    const table=this.db.table(wire.kind),pending=await this.db.outbox.get(id)
    let value=remote
    if(wire.deleted!==(remote===null))throw Error('Invalid tombstone')
    if(pending){
      const result=merge(pending.base,pending.data,remote)
      value=result.value
      if(result.conflict){
        const conflictId=crypto.randomUUID()
        await this.db.conflicts.put({id:conflictId,at:Date.now(),edit:{...pending,data:pending.data??remote}})
        if(pending.kind==='notes'&&pending.data){
          const key='Concurrent draft · '+conflictId,data={...pending.data,id:key}
          await table.put(data)
          await this.db.outbox.put({id:recordId('notes',key),kind:'notes',key,data,base:null})
        }
      }
      if(same(value,remote))await this.db.outbox.delete(id)
      else await this.db.outbox.put({...pending,base:remote,data:value})
    }
    if(value===null)await table.delete(wire.key)
    else{
      const old=await table.get(wire.key)
      const row=materialize(wire.kind,value,old)
      if(wire.kind==='notes'&&old)row.revision=Math.max(row.revision,old.revision+1)
      await table.put(row)
    }
  }
}
