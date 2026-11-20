import {useEffect,useRef,useState} from 'react'
import {liveQuery} from 'dexie'
import {db} from './local'
import {defaultLook,type View,type Look} from './appearance'
import {readLook,shuffleScene,type LocalScene} from './appearance-store'
import type {Session} from './timer'
import {dayOf,project} from './ledger'
import {audioReady,chime} from './capabilities'
export function useAppearance(view:View){
  const [look,setLook]=useState(defaultLook),[uploads,setUploads]=useState<LocalScene[]>([]),[error,setError]=useState('')
  const initialView=useRef(view)
  const [hydrated,setHydrated]=useState(false)
  useEffect(()=>{
    let launched=false
    const settings=liveQuery(readLook).subscribe({next:p=>{
      setLook(p)
      setHydrated(true)
      if(!launched){launched=true;if(p.shuffle)void shuffleScene(initialView.current).catch(e=>setError(String(e)))}
    },error:e=>setError(String(e))})
    const files=liveQuery(()=>db.scenes.toArray()).subscribe({next:setUploads,error:e=>setError(String(e))})
    return()=>{settings.unsubscribe();files.unsubscribe()}
  },[])
  return {look,uploads,error,hydrated}
}
export function useFeedback(active:Session|null,history:Session[],zone:string,look:Look){
  const previous=useRef<{id:string,completed:number}|null>(null)
  const [message,setMessage]=useState('')
  useEffect(()=>{
    const before=previous.current
    const session=active??history.find(s=>s.id===before?.id)
    const finished=session?.segments.filter(s=>s.completed)??[]
    previous.current=active?{id:active.id,completed:finished.length}:null
    if(!session||before?.id!==session.id||finished.length<=before.completed)return
    const last=finished.at(-1)!
    const now=Date.now()
    const all=active?[...history,active]:history
    const today=project({version:1,scoreVersion:1,zone,asOf:now,sessions:all,completions:[]}).get(dayOf(now,zone))
    const count=today?.timers??0
    const text=last.phase+' complete · '+count+' focus '+(count===1?'timer':'timers')+' today · '+Math.floor((today?.focus??0)/60000)+' min focused'
    setMessage(text)
    // The stable segment ID gives exactly one tab ownership of audible/OS feedback.
    const claim=(channel:string)=>db.transaction('rw',db.alerts,async()=>{
      const id=last.id+'/'+channel
      if(await db.alerts.get(id))return false
      await db.alerts.add({id});return true
    })
    if(audioReady()&&look.volume>0&&look.alert!=='Silent')void claim('sound').then(owner=>{
      if(owner)chime(look.alert,look.volume)
    }).catch(()=>{})
    if(look.notify&&'Notification'in window&&Notification.permission==='granted')void claim('notification').then(owner=>{
      if(owner)new Notification('Procus',{body:text,tag:last.id})
    }).catch(()=>{})
  },[active,history,zone,look])
  useEffect(()=>{if(message){const id=setTimeout(()=>setMessage(''),8000);return()=>clearTimeout(id)}},[message])
  return message
}
