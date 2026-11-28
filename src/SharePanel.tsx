import {useState} from 'react'
import {fragment,groups,names,parseFragment,projectSetup,validate,type Group,type Setup} from './sharing'
import {applySetup} from './media-store'
import type {Config} from './timer'
import type {Look} from './appearance'
import type {AudioSettings} from './sound'

export default function SharePanel({look,config,home,audio,hash,close}:{look:Look,config:Config,home:boolean,audio:AudioSettings,hash:string,close:()=>void}){
  const [name,setName]=useState(names[0]),[selected,setSelected]=useState<Group[]>(['theme'])
  const [message,setMessage]=useState(''),[file,setFile]=useState<Setup>(),[link,setLink]=useState('')
  let incoming=file,error=''
  if(hash&&!incoming)try{incoming=parseFragment(hash)}catch{error='This setup link is invalid or uses an unsupported version.'}
  const project=(which:Group[])=>projectSetup(name,which,look,config,home,audio)
  const share=()=>{
    try{
      const url=new URL(location.pathname,location.origin)
      url.hash=fragment(project(selected))
      setLink(url.href);setMessage('')
    }catch(e){setMessage(String(e))}
  }
  const download=()=>{
    const blob=new Blob([JSON.stringify(project(selected))],{type:'application/json'})
    const url=URL.createObjectURL(blob),a=document.createElement('a')
    a.href=url;a.download='procus-setup-v1.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  if(error)return <p role="alert">{error}</p>
  if(incoming){
    const setup=incoming,included=groups.filter(g=>g in setup.groups),before=project(included)
    return <div className="share-panel"><div className="detail-card"><h3>{setup.name}</h3><p>Review what will change before you apply this setup. Timer presets apply to your next session.</p></div>
      {included.map(g=>{
        const previous=before.groups[g]!,next=setup.groups[g]!
        const fields=g==='sounds'?[...new Set([...Object.keys(previous),...Object.keys(next)])]:Object.keys(next)
        return <section key={g} className="detail-card"><h4>{g}</h4>{fields.length===0?<p>{g==='sounds'?'Empty mix':'No portable settings'}</p>:<dl>{fields.map(k=><div key={k}><dt>{k}</dt><dd>{String(previous[k]??'Off')} → {String(next[k]??'Off')}</dd></div>)}</dl>}</section>
      })}
      {message&&<p role="status">{message}</p>}<button className="primary" onClick={()=>void applySetup(setup).then(close).catch(e=>setMessage(String(e)))}>Apply setup</button>
    </div>
  }
  return <div className="share-panel"><label>Setup name<select value={name} onChange={e=>{setName(e.target.value);setLink('')}}>{names.map(n=><option key={n}>{n}</option>)}</select></label>
    <fieldset className="share-options"><legend>Include in link</legend>{groups.map(g=><label className="check" key={g}><input type="checkbox" checked={selected.includes(g)} onChange={()=>{setSelected(selected.includes(g)?selected.filter(x=>x!==g):[...selected,g]);setLink('')}}/>{g}</label>)}</fieldset>
    <p>Only built-in scenes, original music and selected preferences travel. Provider favorites and local uploads stay on this device.</p>
    <button className="primary" disabled={!selected.length} onClick={share}>Create setup link</button>
    {link&&<><label>Portable link<input readOnly value={link} onFocus={e=>e.target.select()}/></label>
      <button onClick={async()=>{try{await navigator.clipboard.writeText(link);setMessage('Link copied.')}catch{setMessage('Select the link and copy it manually.')}}}>Copy link</button>
      {link.length>2000&&<button onClick={download}>Download setup file</button>}</>}
    <label>Preview setup file<input type="file" accept=".json,application/json" onChange={async e=>{const f=e.target.files?.[0];if(f)try{if(f.size>8192)throw Error();setFile(validate(JSON.parse(await f.text())))}catch{setMessage('Invalid setup file.')}}}/></label>
    {message&&<p role="status">{message}</p>}
  </div>
}
