import {db} from '../local'
import {type Room} from './protocol'
// Union observed intervals across overlapping tabs for the same identity and command.
export async function credit(uid:string,id:string,r:Room,from:number,to:number){
  const start=Math.max(r.anchor,from),end=Math.min(r.anchor+r.remaining,r.created+r.lifetime,to)
  if(r.state!=='running'||end<=start)return
  const key=['room-attendance',uid,id,r.revision].join('/')
  await db.transaction('rw',db.syncMeta,async()=>{
    const old:[number,number][]=(await db.syncMeta.get(key))?.value.spans??[]
    const spans:[number,number][]=[]
    for(const [a,b] of [...old,[start,end]].sort((a,b)=>a[0]-b[0])){
      const last=spans.at(-1)
      if(last&&last[1]>=a)last[1]=Math.max(last[1],b)
      else spans.push([a,b])
    }
    await db.syncMeta.put({id:key,value:{phase:r.phase,spans}})
  })
}
