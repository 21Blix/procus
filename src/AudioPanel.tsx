import {useEffect,useState} from 'react'
import {liveQuery} from 'dexie'
import {audioFile,mixer,silent,sounds,tracks,type AudioSettings} from './sound'
import {editAudio,readAudio} from './media-store'
import {providerLink,type ProviderLink} from './providers'

const original=new Audio()
original.loop=true
export function useWorkspaceAudio(){
  const [audio,set]=useState(silent),[error,setError]=useState(''),[running,setRunning]=useState(false)
  const [playing,setPlaying]=useState(false)
  const [hydrated,setHydrated]=useState(false)
  useEffect(()=>{
    const update=()=>setPlaying(!original.paused)
    const fail=()=>setError('The original track could not be played. Try again in the Library.')
    original.addEventListener('play',update);original.addEventListener('pause',update);original.addEventListener('error',fail)
    const sub=liveQuery(readAudio).subscribe({next:value=>{set(value);setHydrated(true)},error:e=>setError(String(e))})
    return()=>{original.removeEventListener('play',update);original.removeEventListener('pause',update);original.removeEventListener('error',fail);sub.unsubscribe()}
  },[])
  useEffect(()=>{void mixer.sync(audio.levels).catch(e=>setError(String(e)))},[audio])
  useEffect(()=>{if(original.dataset.track!==audio.track)original.pause()},[audio.track])
  async function run(action:()=>Promise<unknown>){
    try{setError('');await action()}catch(e){setError(String(e))}
  }
  async function resume(){
    await mixer.resume()
    setRunning(true)
    await mixer.sync((await readAudio()).levels)
  }
  const edit=(fn:(old:AudioSettings)=>AudioSettings)=>run(()=>editAudio(fn))
  return {audio,error,running,playing,hydrated,edit,
    toggle:(id:string)=>run(async()=>{
      if(!(id in audio.levels)&&!Object.keys(audio.levels).length&&!running)await resume()
      await editAudio(old=>{
        const levels={...old.levels}
        if(id in levels)delete levels[id];else levels[id]=40
        return {...old,levels}
      })
    }),
    transport:()=>run(async()=>{if(running){await mixer.pause();setRunning(false)}else await resume()}),
    playTrack:()=>run(async()=>{
      if(!original.paused){original.pause();return}
      if(original.dataset.track!==audio.track){
        const uri=await audioFile(audio.track)
        if((await readAudio()).track!==audio.track)return
        original.src=uri;original.dataset.track=audio.track
      }
      await original.play()
    })}
}
export type AudioControls=ReturnType<typeof useWorkspaceAudio>

function ProviderPlayer({item,online}:{item:ProviderLink,online:boolean}){
  const [load,setLoad]=useState(false),[failed,setFailed]=useState(false)
  useEffect(()=>{if(!online)setLoad(false)},[online])
  useEffect(()=>{
    const violation=(event:SecurityPolicyViolationEvent)=>{
      if(load&&event.effectiveDirective==='frame-src'&&item.embed?.startsWith(event.blockedURI))setFailed(true)
    }
    document.addEventListener('securitypolicyviolation',violation)
    return()=>document.removeEventListener('securitypolicyviolation',violation)
  },[load,item.embed])
  return <section aria-label="Provider player">
    <p>{!online?'Offline. Reconnect to use this provider.':!item.embed?'External-open only. Embedded playback is unsupported here.':failed?'Player unavailable or blocked.':load?'Availability and playback are shown inside the provider player.':'Load the player to connect to '+item.provider+'.'}</p>
    {online&&item.embed&&(!load||failed)?<button onClick={()=>{setFailed(false);setLoad(true)}}>{failed?'Retry player':'Load player'}</button>:null}
    {online&&load&&!failed&&item.embed&&<><iframe title={item.provider+' player'} src={item.embed} allow="encrypted-media; fullscreen; picture-in-picture; autoplay" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" onError={()=>setFailed(true)}/>
      <button onClick={()=>{setLoad(false);setFailed(true)}}>Player blocked or unavailable?</button></>}
    <a className="external-audio" href={item.url} target="_blank" rel="noopener noreferrer">Open at {item.provider}</a>
  </section>
}
export default function AudioPanel({controls:c,online}:{controls:AudioControls,online:boolean}){
  const [tab,setTab]=useState('Sounds'),[category,filter]=useState('All'),[reset,confirm]=useState(false)
  const [input,setInput]=useState(''),[item,select]=useState<ProviderLink>(),[invalid,setInvalid]=useState(false)
  const {audio}=c
  return <div className="audio-panel">
    <div className="filters">{['Sounds','My Music','Library'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {c.error&&<p role="alert">{c.error}</p>}
    {tab==='Sounds'?<>
      <div className="mix-tools"><button disabled={!Object.keys(audio.levels).length} onClick={c.transport}>{c.running?'Pause mix':'Resume mix'}</button>
      <button disabled={!Object.keys(audio.levels).length} onClick={()=>confirm(true)}>Clear mix</button></div>
      {reset&&<div><p>Remove every sound and its gain from this mix?</p><button onClick={()=>{void c.edit(old=>({...old,levels:{}}));confirm(false)}}>Confirm clear</button><button onClick={()=>confirm(false)}>Keep mix</button></div>}
      <label>Sound category<select value={category} onChange={e=>filter(e.target.value)}>{['All',...new Set(sounds.map(s=>s.category))].map(x=><option key={x}>{x}</option>)}</select></label>
      <div className="sound-grid">{sounds.filter(s=>category==='All'||s.category===category).map(s=><div key={s.id}>
        <button aria-pressed={s.id in audio.levels} onClick={()=>c.toggle(s.id)}>{s.label}</button>
        {s.id in audio.levels&&<label>{s.label} gain · {audio.levels[s.id]}%<input type="range" min="0" max="100" value={audio.levels[s.id]} onChange={e=>{const value=Number(e.target.value);void c.edit(old=>({...old,levels:{...old.levels,[s.id]:value}}))}}/></label>}
      </div>)}</div><small>Binaural tones use separate left and right channels.</small>
    </>:tab==='Library'?<>
      <label>Original track<select value={audio.track} onChange={e=>{const track=e.target.value;void c.edit(old=>({...old,track}))}}>{tracks.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      <button onClick={c.playTrack}>{c.playing?'Pause track':'Play track'}</button><p>Original CC0 music · available offline</p>
    </>:<>
      <form onSubmit={e=>{e.preventDefault();const link=providerLink(input);select(link);setInvalid(!link)}}>
        <label>Public music or video URL<input type="url" required value={input} onChange={e=>setInput(e.target.value)}/></label>
        <button>Review link</button></form>
      {invalid&&<p role="alert">Unsupported or private link. Use a public Spotify, Apple Music, SoundCloud, YouTube or Amazon Music item URL.</p>}
      {item&&<><ProviderPlayer key={item.url} item={item} online={online}/>
        <button disabled={audio.favorites.includes(item.url)} onClick={()=>c.edit(old=>({...old,favorites:[...new Set([...old.favorites,item.url])]}))}>Save favorite</button></>}
      <h3>Favorite links</h3>{audio.favorites.length===0&&<p>Your saved provider links appear here.</p>}
      {audio.favorites.map(url=><div className="favorite-link" key={url}><button onClick={()=>{select(providerLink(url));setInput(url);setInvalid(false)}}>{url}</button>
        <button aria-label={'Remove '+url} onClick={()=>c.edit(old=>({...old,favorites:old.favorites.filter(x=>x!==url)}))}>Remove</button></div>)}
    </>}
  </div>
}
