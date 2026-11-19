import {useEffect,useRef,useState} from 'react'
import type {Look,Projection} from './appearance'

export const tones={Bell:[660,990],Ripple:[440,554,660],Ember:[392,294]} as const
let audio:AudioContext|undefined
export const audioReady=()=>audio?.state==='running'
export function armAudio(){
  if(!window.AudioContext)return
  try{audio??=new AudioContext();if(audio.state==='suspended')void audio.resume().catch(()=>{})}catch{/* Visual feedback remains available. */}
}
export function chime(name:string,volume:number){
  const notes=tones[name as keyof typeof tones]
  if(!audio||!notes||!volume)return
  for(const [i,hz] of notes.entries()){
    const start=audio.currentTime+i*.14,osc=audio.createOscillator(),gain=audio.createGain()
    osc.frequency.value=hz;gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.002,volume*.16),start+.018)
    gain.gain.exponentialRampToValueAtTime(.001,start+.38);osc.connect(gain);gain.connect(audio.destination)
    osc.onended=()=>{osc.disconnect();gain.disconnect()};osc.start(start);osc.stop(start+.4)
  }
}
type PipAPI={requestWindow:(options:{width:number,height:number})=>Promise<Window>}
export function useCapabilities(look:Look,model:Projection,task:string){
  const pipAPI=(window as Window & {documentPictureInPicture?:PipAPI}).documentPictureInPicture
  const [mini,setMini]=useState(false),[pip,setPip]=useState<Window|null>(null),[message,setMessage]=useState('')
  const [full,setFull]=useState(!!document.fullscreenElement)
  const [online,setOnline]=useState(navigator.onLine)
  const [permission,setPermission]=useState<string>('Notification' in window?Notification.permission:'unsupported')
  const [wake,setWake]=useState('wakeLock' in navigator?'Off':'Unsupported')
  const [visible,setVisible]=useState(!document.hidden),[reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const clock=useRef<HTMLElement|null>(null),caption=useRef<HTMLElement|null>(null)
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)'),motion=()=>setReduced(media.matches)
    const visibility=()=>{setVisible(!document.hidden);if('Notification'in window)setPermission(Notification.permission)}
    const fullscreen=()=>setFull(!!document.fullscreenElement),network=()=>setOnline(navigator.onLine)
    window.addEventListener('online',network);window.addEventListener('offline',network)
    media.addEventListener('change',motion);document.addEventListener('visibilitychange',visibility);document.addEventListener('fullscreenchange',fullscreen)
    return()=>{media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',visibility);document.removeEventListener('fullscreenchange',fullscreen);window.removeEventListener('online',network);window.removeEventListener('offline',network)}
  },[])
  useEffect(()=>{
    if(!('wakeLock' in navigator)){setWake('Unsupported');return}
    let alive=true,lock:WakeLockSentinel|undefined
    if(!look.wake||!visible)setWake(look.wake?'Released':'Off')
    else{
      setWake('Requesting')
      navigator.wakeLock.request('screen').then(s=>{
        if(!alive){void s.release();return}
        lock=s;setWake('Active');s.addEventListener('release',()=>{if(alive)setWake('Released')})
      }).catch(()=>{if(alive)setWake('Unavailable or denied')})
    }
    return()=>{alive=false;void lock?.release().catch(()=>{})}
  },[look.wake,visible])
  useEffect(()=>{
    if(!pip)return
    const doc=pip.document;doc.title='Procus focus timer';doc.documentElement.lang='en'
    doc.body.style.cssText='margin:0;background:#142032;color:#f4f7fb;display:grid;place-content:center;text-align:center;min-height:100vh;font-family:system-ui'
    caption.current=doc.createElement('p');clock.current=doc.createElement('strong')
    clock.current.style.cssText='font:clamp(32px,16vw,100px) monospace';clock.current.setAttribute('role','timer')
    doc.body.replaceChildren(caption.current,clock.current)
    const closed=()=>setPip(null);pip.addEventListener('pagehide',closed)
    return()=>{pip.removeEventListener('pagehide',closed);if(!pip.closed)pip.close()}
  },[pip])
  useEffect(()=>{if(pip&&clock.current&&caption.current){clock.current.textContent=model.text;caption.current.textContent=model.phase+(look.pipTask&&task?' · '+task:'')}},[pip,model.text,model.phase,task,look.pipTask])
  async function openPip(){
    if(pip){pip.close();setPip(null);return}
    if(pipAPI)try{setPip(await pipAPI.requestWindow({width:340,height:180}));setMessage('');return}catch{setMessage('Picture-in-picture unavailable. Narrow timer opened.')}
    setMini(true)
  }
  async function fullscreen(){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();setMessage('')}
    catch{setMessage('Full screen unavailable in this window.')}
  }
  async function notifications(){
    if(!('Notification'in window))return 'unsupported'
    try{const value=await Notification.requestPermission();setPermission(value);return value}
    catch{setPermission('unavailable');return 'unavailable'}
  }
  return {mini,setMini,pip:!!pip,pipSupported:!!pipAPI,openPip,full,fullscreen,wake,visible,reduced,online,message,permission,notifications}
}
export type Capabilities=ReturnType<typeof useCapabilities>
