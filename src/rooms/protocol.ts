export const focusMs=25*60000
export const breakMs=5*60000
export const driftLimit=2000
export type Command='start'|'pause'|'resume'|'skip'|'end'
export type Room={
  hostUid:string,name:string,revision:number,phase:'Focus'|'Break',state:'ready'|'running'|'paused'|'ended',
  created:number,anchor:number,remaining:number,lifetime:number,commandId:string
}
export const validInvite=(id:string)=>/^[a-f0-9]{32}$/.test(id)
export const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
export const remaining=(room:Room,serverNow:number)=>Math.max(0,room.remaining-(room.state==='running'?Math.max(0,serverNow-room.anchor):0))
export const expired=(room:Room,serverNow:number)=>serverNow>=room.created+room.lifetime
export function transition(room:Room,command:Command,serverNow:number){
  if(room.state==='ended'||expired(room,serverNow))throw Error('Room ended or expired. Return to your workspace.')
  const phase=command==='skip'?(room.phase==='Focus'?'Break':'Focus'):room.phase
  const left=Math.round(remaining(room,serverNow))
  if(command==='start'&&room.state!=='ready'||command==='resume'&&(room.state!=='paused'||!left)||command==='pause'&&(room.state!=='running'||!left))throw Error('That command is no longer available.')
  return {phase,state:command==='end'?'ended':command==='pause'?'paused':'running',
    remaining:command==='skip'?(phase==='Focus'?focusMs:breakMs):left}
}
