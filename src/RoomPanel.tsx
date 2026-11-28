import {useEffect,useRef,useState} from 'react'
import {db} from './local'
import {accountsEnabled} from './sync/config'
import {commandRoom,createRoom,follow,identify,mono,owned,removeRoom,roomError,type Connection,type Feed} from './rooms/service'
import {driftLimit,expired,remaining,validInvite,type Command} from './rooms/protocol'
import {credit} from './rooms/attendance'

const initial:Feed={status:'Connecting to room',online:false}
export default function RoomPanel({invite,close}:{invite:string|null,close:()=>void}){
  const [id,setId]=useState(''),[client,setClient]=useState<Connection>(),[feed,setFeed]=useState<Feed>(initial)
  const [name,setName]=useState(''),[link,setLink]=useState(invite??''),[message,setMessage]=useState('')
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[attempt,retry]=useState(0),[now,tick]=useState(mono)
  const disconnect=useRef<()=>void>(undefined)
  const cacheExpiry=useRef(0)
  useEffect(()=>{
    let active=true
    if(accountsEnabled&&db.uid&&invite===null&&!id){
      void identify(db.uid).then(async c=>{
        const existing=await owned(c)
        if(active){setClient(c);setId(existing??'');setReady(true)}
      }).catch(e=>{if(active)setMessage(roomError(e))})
    }else setReady(true)
    return ()=>{active=false}
  },[attempt,invite,id])
  useEffect(()=>{
    if(!client||!id)return
    let active=true,confirmed=false
    cacheExpiry.current=0
    const key='room-cache/'+client.user.uid+'/'+id
    const empty={...initial,status:navigator.onLine?initial.status:'Room disconnected · reconnect or continue solo'}
    setFeed(empty)
    void db.syncMeta.get(key).then(row=>{
      if(active&&!confirmed&&row&&Date.now()<row.value.expiresLocal){
        cacheExpiry.current=row.value.expiresLocal
        setFeed({...empty,room:row.value.room,status:'Last confirmed snapshot · reconnect to calibrate'})
      }
    }).catch(()=>{})
    let stop:undefined|(()=>void)
    try{stop=follow(client,id,state=>{
      confirmed=true
      if(!state.room&&state.status.startsWith('Room disconnected'))setFeed(old=>({...state,room:old.room,cal:old.cal}))
      else setFeed(state)
      if(state.room&&state.cal&&state.online){
        const room=state.room,expiresLocal=Date.now()+room.created+room.lifetime-(mono()+state.cal.offset)
        cacheExpiry.current=expiresLocal
        void db.syncMeta.put({id:key,value:{room,expiresLocal}}).catch(()=>{})
      }
    })}catch(e){setFeed({online:false,status:roomError(e)})}
    const timer=setInterval(()=>tick(mono()),250)
    disconnect.current=()=>{stop?.();stop=undefined}
    return ()=>{active=false;disconnect.current?.();clearInterval(timer)}
  },[client,id,attempt])
  const room=feed.room,cal=feed.cal,isHost=!!client&&client.user.uid===room?.hostUid
  const serverNow=cal?now+cal.offset:room?.anchor??0
  const timedOut=!!room&&(cal?expired(room,serverNow):cacheExpiry.current>0&&Date.now()>=cacheExpiry.current)
  const left=room?remaining(room,serverNow):0
  const reliable=!!cal&&cal.uncertainty<=driftLimit&&feed.online
  useEffect(()=>{if(timedOut)disconnect.current?.()},[timedOut])
  useEffect(()=>{
    if(!client||!room||!cal||!reliable||room.state!=='running'||timedOut)return
    let from=mono()+cal.offset
    const record=()=>{const to=mono()+cal.offset;void credit(client.user.uid,id,room,from,to).catch(()=>{});from=to}
    const timer=setInterval(record,15000)
    return ()=>{clearInterval(timer);record()}
  },[room?.revision,id,cal,reliable,timedOut,client])
  useEffect(()=>{
    if(!room||!client||!isHost||room.state!=='ended'&&!timedOut)return
    const timer=setTimeout(()=>{void removeRoom(client,id).then(()=>{setId('');setFeed(initial);setMessage('Room closed and invitation removed.')}).catch(e=>setMessage(roomError(e)))},2000)
    return ()=>clearTimeout(timer)
  },[room?.state,client,id,isHost,timedOut])
  async function run(action:()=>Promise<void>){
    setBusy(true);setMessage('')
    try{await action()}catch(e){setMessage(roomError(e))}finally{setBusy(false)}
  }
  async function join(){
    let token=link.trim()
    if(token.includes('#')){
      const url=new URL(token,location.origin)
      if(url.origin!==location.origin||!url.hash.startsWith('#room='))throw Error('Invalid invitation. Ask the host for a link from this site.')
      token=url.hash.slice(6)
    }
    if(!validInvite(token))throw Error('Invalid invitation. Ask the host for a new link.')
    const c=await identify(db.uid);setClient(c);setId(token)
  }
  const send=(cmd:Command)=>run(async()=>{if(client&&room&&cal)await commandRoom(client,id,room.revision,cmd,cal)})
  const share=location.origin+location.pathname+'#room='+id
  return <section className="room-panel">
    {!accountsEnabled?<section className="detail-card"><h3>Rooms are unavailable</h3><p>Your solo timer is ready whenever you are.</p></section>:!id?<fieldset className="room-entry" disabled={busy||!ready} aria-label="Join or host a room">
      {db.uid&&invite===null&&<section className="detail-card"><h3>Host a room</h3><label>Room name<input maxLength={64} value={name} onChange={e=>setName(e.target.value)}/></label>
      <button disabled={!name.trim()||!client} onClick={()=>run(async()=>setId(await createRoom(client!,name)))}>Create room</button></section>}
      {!db.uid&&<p>Sign in from Account and data to host. An invitation lets you join as a guest.</p>}
      <section className="detail-card"><h3>Join a room</h3>
      <label>Room invitation<input value={link} onChange={e=>setLink(e.target.value)}/></label>
      <button className="primary" disabled={!link} onClick={()=>run(join)}>Join room</button></section>
    </fieldset>:<>
      <section className="detail-card room-summary">
      {room&&!timedOut&&<><h3>{room.name}</h3><p>{isHost?'Host':'Participant · the host controls the timer'}</p></>}
      <p role="status">{timedOut?'Room expired. Request a new invitation or continue solo.':feed.status}</p>
      {room&&!timedOut&&<>
        <p>{room.phase} · {room.state}</p><output aria-label="Room time" aria-live="off">{Math.floor(Math.ceil(left/1000)/60)}:{String(Math.ceil(left/1000)%60).padStart(2,'0')}</output>
        {left===0&&room.state==='running'&&<p>Waiting for host to advance the phase.</p>}
        {room.state==='ended'&&<p>Room ended. Return to your solo workspace.</p>}</>}</section>
        {room&&!timedOut&&isHost&&room.state!=='ended'&&<><section className="detail-card"><h3>Invite someone</h3><label>Invitation link<input readOnly value={share} onFocus={e=>e.target.select()}/></label>
        <p>Anyone with this link can join and view the room timer.</p>
        <button onClick={()=>run(async()=>{await navigator.clipboard.writeText(share);setMessage('Invitation copied.')})}>Copy invitation</button></section>
        <fieldset disabled={busy||!reliable}><legend>Host controls</legend>
          {room.state==='ready'?<button onClick={()=>send('start')}>Start room timer</button>:room.state==='paused'?<button onClick={()=>send('resume')}>Resume room timer</button>:<button disabled={!left} onClick={()=>send('pause')}>Pause room timer</button>}
          <button onClick={()=>send('skip')}>Skip phase</button><button onClick={()=>send('end')}>End room</button>
        </fieldset></>}
      {cal&&<small>Clock uncertainty ±{Math.ceil(cal.uncertainty)} ms</small>}
      {!reliable&&client&&!client.user.isAnonymous&&invite===null&&!room&&<button onClick={()=>run(async()=>{await removeRoom(client,id);setId('');setMessage('Closed invitation removed.')})}>Clean up ended or expired room</button>}
    </>}
    {message&&<p role="status">{message}</p>}
    {accountsEnabled&&(message||id&&!reliable)&&<button onClick={()=>{setMessage('');retry(v=>v+1)}}>Retry room connection</button>}
    <button onClick={close}>Return to solo</button>
  </section>
}
