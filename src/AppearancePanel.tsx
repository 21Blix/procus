import {useEffect,useRef,useState,type ReactNode} from 'react'
import {catalog,clockText,faces,modes,palettes,projectInterval,quotes,renderers,sections,type Look,type Projection,type Scene,type Section,type View} from './appearance'
import {applyScene,editLook,favorite,setLook,shuffleScene,type LocalScene} from './appearance-store'
import {importScene,exportScene} from './scene-media'
import {Flip,TimerDisplay,typeStyle} from './Display'
import {armAudio,chime,tones,type Capabilities} from './capabilities'
function Choice({label,value,options,onChange}:{label:string,value:string,options:readonly string[],onChange:(value:string)=>void}){
  return <label>{label}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{options.map(o=><option key={o}>{o}</option>)}</select></label>
}
function Toggle({children,value,onChange}:{children:ReactNode,value:boolean,onChange:(v:boolean)=>void}){
  return <label className="check"><input type="checkbox" checked={value} onChange={e=>onChange(e.target.checked)}/>{children}</label>
}
function PercentSlider({label,value,save}:{label:string,value:number,save:(n:number)=>void}){
  const [draft,setDraft]=useState(Math.round(value*100))
  const input=useRef<HTMLInputElement>(null)
  useEffect(()=>{if(document.activeElement!==input.current)setDraft(Math.round(value*100))},[value])
  return <label>{label} · {draft}%<input ref={input} aria-label={label} type="range" min="0" max="100" value={draft} onChange={e=>{
    const n=e.currentTarget.valueAsNumber;setDraft(n);save(n/100)
  }}/></label>
}
type Props={look:Look,view:View,model:Projection,scenes:Scene[],uploads:LocalScene[],caps:Capabilities,homeQuote:boolean,openTimer:()=>void,toggleQuote:()=>void,clear:()=>void,initialSection?:Section}
export default function AppearancePanel({look,view,model,scenes,uploads,caps,homeQuote,openTimer,toggleQuote,clear,initialSection}:Props){
  const [section,sectionTo]=useState<Section>(initialSection??(sections.includes(look.destination as Section)?look.destination as Section:look.last))
  const [target,setTarget]=useState(view),[preview,setPreview]=useState(look.scene[view]),[filter,setFilter]=useState('All')
  const [sample,setSample]=useState(50),[sampleFace,setSampleFace]=useState(look.face)
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const run=(promise:Promise<unknown>)=>{setError('');void promise.catch(e=>setError(String(e)))}
  const save=<K extends keyof Look>(key:K,value:Look[K])=>run(setLook(key,value))
  const choose=(s:Section)=>{sectionTo(s);save('last',s)}
  const mapped=scenes.find(s=>s.id===preview)
  const local=uploads.find(s=>s.id===preview)
  const categories=[...new Set(catalog.map(s=>s.category))]
  const matches=scenes.filter(s=>filter==='All'||filter===s.category||(filter==='Favorites'&&look.favorites.includes(s.id)))
  const opacity=look.opacities[preview]??1
  async function upload(files:FileList|null){
    if(!files?.length)return
    setBusy(true);setError('')
    try{for(const file of Array.from(files)){const id=await importScene(file);setFilter('Uploads');setPreview(id)}}
    catch(e){setError(e instanceof Error?e.message:String(e))}
    finally{setBusy(false)}
  }
  const select=(key:'size'|'palette'|'alert'|'tally'|'format'|'quoteGroup'|'greeting'|'destination'|'category',label:string,options:readonly string[])=>
    <Choice label={label} value={look[key]} options={options} onChange={v=>save(key,v as Look[typeof key])}/>
  const toggle=(key:'digits'|'progress'|'flipClock'|'seconds'|'quoteFocus'|'shuffle'|'animate'|'streak'|'pipTask'|'wake',label:string)=>
    <Toggle value={look[key]} onChange={v=>save(key,v)}>{label}</Toggle>
  const sampleModel=projectInterval(25*60000,25*60000*sample/100,'Sample')
  return <div className="appearance">
    <div className="section-menu" role="group" aria-label="Settings categories">{sections.map(s=><button key={s} aria-pressed={s===section} onClick={()=>choose(s)}>{s}</button>)}</div>
    <div className="section-picker"><Choice label="Settings category" options={sections} value={section} onChange={s=>choose(s as Section)}/></div>
    <section className="settings-content" aria-label={section}><h3>{section}</h3>
    {section==='Timer display'&&<>
      <button onClick={openTimer}>Focus duration, breaks and study goal</button>
      <label>Preview progress · {sample}%<input type="range" min="0" max="100" value={sample} onChange={e=>setSample(+e.target.value)}/></label>
      <div className="render-grid">{renderers.map(style=><button key={style} aria-label={style+' renderer'} aria-pressed={look.renderer===style} onClick={()=>save('renderer',style)}>
        <div style={typeStyle(look)}><TimerDisplay preview style={style} digits={look.digits} model={sampleModel}/></div><strong>{style}</strong></button>)}</div>
      {toggle('digits','Show digits on graphical timers')}{toggle('progress','Show separate progress line')}
      {select('tally','Focus tallies',['Off','Pebbles','Moon cycle'])}
      <div className="field-pair">{select('alert','Completion sound',['Silent',...Object.keys(tones)])}<PercentSlider label="Alert volume" value={look.volume} save={v=>save('volume',v)}/></div>
      <button disabled={look.alert==='Silent'} onClick={()=>{armAudio();chime(look.alert,look.volume)}}>Preview sound</button>
    </>}
    {section==='Clock & quotes'&&<>
      <div className="clock-sample" style={typeStyle({...look,face:sampleFace})}>{look.flipClock?<Flip text={clockText(new Date(),look)}/>:clockText(new Date(),look)}</div>
      <div className="field-pair"><Choice label="Preview typeface" value={sampleFace} options={Object.keys(faces)} onChange={v=>setSampleFace(v as Look['face'])}/><button disabled={sampleFace===look.face} onClick={()=>save('face',sampleFace)}>Apply typeface</button></div>
      <div className="field-pair">{select('size','Display size',['Small','Regular','Huge'])}{select('format','Clock format',['12-hour','24-hour'])}</div>
      {toggle('seconds','Show clock seconds')}{toggle('flipClock','Flip clock')}{select('palette','Flip palette',Object.keys(palettes))}
      <label>Display name<input maxLength={100} key={look.name} defaultValue={look.name} onBlur={e=>save('name',e.target.value.trim())} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label>
      {select('greeting','Greeting',['Dynamic','Generic','Hidden'])}{select('quoteGroup','Quote category',['All',...Object.keys(quotes)])}
      <Toggle value={homeQuote} onChange={toggleQuote}>Show Home quote</Toggle>{toggle('quoteFocus','Show Focus quote')}
    </>}
    {section==='Scenes'&&<>
      <div className="field-pair"><Choice label="Scene destination" value={target} options={modes} onChange={v=>{setTarget(v as View);setPreview(look.scene[v as View])}}/>
      <Choice label="Browse category" value={filter} options={['All',...categories,'Uploads','Favorites']} onChange={setFilter}/></div>
      {!matches.length&&<small>{filter==='Favorites'?'Save a favorite from the scene preview.':'Upload a scene to see it here.'}</small>}
      <div className="scene-gallery">{matches.map(s=><button key={s.id} aria-label={'Preview '+s.name} aria-pressed={preview===s.id} onClick={()=>setPreview(s.id)}>
        <img src={s.url} alt=""/><strong>{s.name}</strong><small>{look.scene[target]===s.id?'Applied · ':''}{s.category}{look.favorites.includes(s.id)?' · ★':''}</small></button>)}</div>
      {mapped?<section className="detail-card"><h4>{look.scene[target]===mapped.id?'Current scene':'Preview scene'}</h4><div className="scene-preview"><img src={mapped.url} alt="" style={{opacity}}/><strong>{target==='Home'?clockText(new Date(),look):model.text}</strong><span>{target} preview · {mapped.name}</span></div>
      <div className="actions"><button className="primary" onClick={()=>run(applyScene(target,preview))}>Apply to {target}</button><button onClick={()=>run(applyScene(target,preview,true))}>Apply to all</button>
      <button aria-pressed={look.favorites.includes(preview)} onClick={()=>run(favorite(preview))}>{look.favorites.includes(preview)?'Remove favorite':'Save favorite'}</button>
      {local&&<button onClick={()=>run(exportScene(local))}>Export original</button>}</div></section>:<p>Scene missing on this device. Choose or upload a replacement.</p>}
      <PercentSlider key={preview} label="Scene opacity" value={opacity} save={v=>run(editLook(p=>({opacities:{...p.opacities,[preview]:v}})))}/>
      <label className="drop-zone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)void upload(e.dataTransfer.files)}}>Upload or drop local scenes
        <input aria-label="Upload local scenes" type="file" multiple disabled={busy} accept="image/jpeg,image/png,image/webp,.heic,.heif,video/mp4,video/webm" onChange={e=>{void upload(e.target.files);e.target.value=''}}/>
        <small>JPEG, PNG, WebP, MP4 or WebM · 5 MB maximum · 800 px minimum width. For HEIC, export a JPEG locally first. Uploads stay on this device.</small></label>
      {busy&&<p role="status">Reading local media…</p>}
      {select('category','Shuffle built-in category',['All',...categories])}
      <button onClick={()=>run(shuffleScene(target).then(setPreview))}>Shuffle {target} now</button>{toggle('shuffle','Shuffle opening view on launch')}
    </>}
    {section==='Extras'&&<>
      {toggle('animate','Animate scenes')}{caps.reduced&&<p>Reduced motion is active. Scenes use still posters.</p>}
      {toggle('streak','Show dashboard streak')}{select('destination','Open settings at',['Last visited',...sections])}
      <button onClick={clear}>Enter clear mode</button>
      <div className="cap-row"><button disabled={!document.fullscreenEnabled} onClick={caps.fullscreen}>{caps.full?'Exit full screen':'Enter full screen'}</button>{!document.fullscreenEnabled&&<small>Full screen unsupported</small>}</div>
      {toggle('pipTask','Show current priority in mini timer')}<button onClick={caps.openPip}>{caps.pip?'Close picture-in-picture':caps.pipSupported?'Open picture-in-picture':'Open narrow timer'}</button>
      {!caps.pipSupported&&<small>Document picture-in-picture unsupported here. Narrow timer uses this window.</small>}
      <Toggle value={look.wake} onChange={v=>save('wake',v)}>Keep screen awake</Toggle><small>Screen wake lock · {caps.wake}</small>
      <button onClick={async()=>{if(look.notify)save('notify',false);else save('notify',await caps.notifications()==='granted')}}>{look.notify?'Turn off desktop alerts':'Enable desktop alerts'}</button>
      <small>Notification permission · {caps.permission}. In-page completion feedback is available.</small>
      {caps.message&&<p role="status">{caps.message}</p>}
    </>}
    {error&&<p role="alert">{error}</p>}</section></div>
}
