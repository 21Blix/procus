import {signInAnonymously,type User} from 'firebase/auth'
import {doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp,writeBatch,type DocumentData} from 'firebase/firestore'
import {firebase,roomGuest} from '../sync/firebase'
import {emulator,firebaseOptions} from '../sync/config'
import {driftLimit,focusMs,randomId,transition,validInvite,type Room,type Command} from './protocol'

export type Connection=ReturnType<typeof firebase>&{user:User}
export const operations={pointerReads:0,transactionReads:0,calibrationReads:0,deliveries:0,writes:0,deletes:0,attaches:0}
export const mono=()=>performance.timeOrigin+performance.now()
export type Calibration={offset:number,uncertainty:number}
export async function identify(uid:string|null):Promise<Connection>{
  const client=uid?firebase():roomGuest()
  await client.auth.authStateReady()
  if(!uid&&!client.auth.currentUser){
    const login=async()=>{if(!client.auth.currentUser)await signInAnonymously(client.auth)}
    if(navigator.locks)await navigator.locks.request('procus-room-guest-auth',login)
    else await login()
  }
  const user=client.auth.currentUser
  if(!user||uid&&user.uid!==uid)throw Error('Sign in again to use rooms.')
  return {...client,user}
}
export function decode(data:DocumentData):Room{
  return {...data,anchor:data.anchor.toMillis(),created:data.created.toMillis()} as Room
}
export async function owned(c:Connection){
  operations.pointerReads++
  return (await getDocFromServer(doc(c.cloud,'roomOwners',c.user.uid))).data()?.roomId as string|undefined
}
export async function createRoom(c:Connection,name:string,lifetime=4*3600000){
  if(!navigator.onLine)throw Error('Room disconnected. Reconnect before creating a room.')
  if(c.user.isAnonymous||!name.trim()||name.trim().length>64)throw Error('Sign in and enter a room name of up to 64 characters.')
  const id=randomId(),batch=writeBatch(c.cloud)
  batch.set(doc(c.cloud,'roomOwners',c.user.uid),{roomId:id})
  batch.set(doc(c.cloud,'rooms',id),{hostUid:c.user.uid,name:name.trim(),revision:0,phase:'Focus',state:'ready',
    created:serverTimestamp(),anchor:serverTimestamp(),remaining:focusMs,lifetime,commandId:randomId()})
  await batch.commit();operations.writes+=2
  return id
}
export async function removeRoom(c:Connection,id:string){
  const batch=writeBatch(c.cloud)
  batch.delete(doc(c.cloud,'rooms',id));batch.delete(doc(c.cloud,'roomOwners',c.user.uid))
  await batch.commit();operations.deletes+=2
}
export async function calibrate(c:Connection,id:string,clock=mono):Promise<Calibration>{
  // batchGet supplies an authenticated server readTime even for a room whose last command was hours ago.
  const token=await c.user.getIdToken()
  const base='projects/'+firebaseOptions.projectId+'/databases/(default)/documents'
  const host=emulator?'http://127.0.0.1:8080':'https://firestore.googleapis.com'
  const before=clock()
  operations.calibrationReads++
  const response=await fetch(host+'/v1/'+base+':batchGet',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({documents:[base+'/rooms/'+id]}),cache:'no-store'})
  if(!response.ok)throw Object.assign(Error('Room calibration failed.'),{code:response.status===403?'permission-denied':response.status===429?'resource-exhausted':'unavailable'})
  const payload=await response.json(),after=clock()
  const sample=Array.isArray(payload)?payload[0]:payload
  const stamp=Date.parse(sample?.readTime)
  if(!sample?.found||!Number.isFinite(stamp))throw Error('Server clock unavailable. Reconnect to calibrate.')
  return {offset:stamp-(before+after)/2,uncertainty:(after-before)/2+1}
}
export async function commandRoom(c:Connection,id:string,expected:number,cmd:Command,cal:Calibration){
  if(!navigator.onLine||cal.uncertainty>driftLimit)throw Error('Reconnect and calibrate before sending a command.')
  const ref=doc(c.cloud,'rooms',id),commandId=randomId()
  const issued=mono()
  let interrupted=false
  const markOffline=()=>{interrupted=true}
  addEventListener('offline',markOffline)
  try{await runTransaction(c.cloud,async tx=>{
    operations.transactionReads++
    const snap=await tx.get(ref)
    if(interrupted||!navigator.onLine||mono()-issued>10000)throw Error('Command expired. Review the latest room state and retry.')
    if(!snap.exists())throw Error('Room unavailable.')
    const r=decode(snap.data())
    if(r.revision!==expected)throw Error('Stale command. Review the latest room state.')
    if(r.hostUid!==c.user.uid)throw Error('Only the host can change the room timer.')
    tx.update(ref,{...transition(r,cmd,mono()+cal.offset),revision:expected+1,anchor:serverTimestamp(),commandId})
  })}finally{removeEventListener('offline',markOffline)}
  operations.writes++
}
export function roomError(e:unknown){
  const code=(e as {code?:string})?.code
  if(code==='permission-denied'||code==='not-found')return 'Invite invalid or expired. Ask the host for a new link, or return to solo.'
  if(code==='resource-exhausted'||code==='auth/too-many-requests')return 'Room service is full. Try again later or continue solo.'
  if(code==='unavailable'||!navigator.onLine)return 'Room disconnected. Continue solo or reconnect.'
  return e instanceof Error?e.message:'Room unavailable. Try again or return to solo.'
}
export type Feed={room?:Room,cal?:Calibration,status:string,online:boolean}
export function follow(c:Connection,id:string,receive:(state:Feed)=>void){
  if(!validInvite(id))throw Error('Invalid invitation.')
  if(!navigator.locks||!globalThis.BroadcastChannel)throw Error('Shared rooms require Web Locks and BroadcastChannel in this browser. Continue solo.')
  const key=['procus.rooms',firebaseOptions.projectId,c.user.uid,id].join('.')
  const bus=new BroadcastChannel(key),abort=new AbortController()
  let state:Feed={status:'Connecting to room',online:false},leader=false,terminal=false
  let unsubscribe:undefined|(()=>void),generation=0,sampling=0
  const publish=(next:Feed)=>{state=next;receive(next);bus.postMessage({state:next})}
  bus.onmessage=({data})=>{
    if(leader&&data.hello)bus.postMessage({state})
    if(!leader&&data.state){state=data.state;receive(state);if(state.room?.state==='ended'){terminal=true;abort.abort()}}
  }
  const refresh=async()=>{
    const ticket=++sampling
    try{
      const cal=await calibrate(c,id)
      if(ticket===sampling&&!abort.signal.aborted)publish({...state,cal,status:cal.uncertainty>driftLimit?'Clock uncertainty exceeds 2 seconds. Retry calibration.':state.online?'Connected':'Connecting to room'})
    }catch(e){if(ticket===sampling&&!abort.signal.aborted)publish({...state,cal:undefined,status:roomError(e)})}
  }
  const connect=()=>{
    if(!leader||terminal||!navigator.onLine)return
    const current=++generation
    unsubscribe?.()
    void refresh()
    operations.attaches++
    unsubscribe=onSnapshot(doc(c.cloud,'rooms',id),{includeMetadataChanges:true},snap=>{
      if(current!==generation||snap.metadata.hasPendingWrites)return
      if(snap.metadata.fromCache){publish({...state,online:false,status:'Room disconnected · last confirmed state'});return}
      if(!snap.exists()){publish({online:false,status:'Room closed. Return to solo.'});return}
      const room=decode(snap.data())
      operations.deliveries++
      publish({room,online:true,cal:state.cal,status:state.cal?state.cal.uncertainty>driftLimit?'Clock uncertainty exceeds 2 seconds. Retry calibration.':'Connected':state.status})
      if(room.state==='ended'){terminal=true;unsubscribe?.();sampling++}
    },e=>{if(current===generation)publish({online:false,status:roomError(e)})})
  }
  const offline=()=>{if(leader&&!terminal){generation++;sampling++;unsubscribe?.();publish({...state,online:false,status:'Room disconnected · last confirmed state'})}}
  const wake=()=>{if(leader&&!terminal&&!document.hidden&&navigator.onLine)void refresh()}
  addEventListener('online',connect);addEventListener('offline',offline);document.addEventListener('visibilitychange',wake)
  void navigator.locks.request(key,{signal:abort.signal},async()=>{
    if(terminal||abort.signal.aborted)return
    leader=true;connect()
    await new Promise<void>(resolve=>abort.signal.addEventListener('abort',()=>resolve(),{once:true}))
  }).catch(e=>{if(!abort.signal.aborted)receive({online:false,status:roomError(e)})})
  bus.postMessage({hello:true})
  return ()=>{generation++;sampling++;abort.abort();unsubscribe?.();bus.close();removeEventListener('online',connect);removeEventListener('offline',offline);document.removeEventListener('visibilitychange',wake)}
}
