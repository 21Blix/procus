import React,{lazy,Suspense,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {accountsEnabled,authMarker} from './sync/config'
import {liveQuery} from 'dexie'
import {change,db,due,initial,read,saveTimerSettings,type Intent} from './local'
import {current,defaults,phases,preset,streak,totals,type Config,type Mode,type Session} from './timer'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/space-mono/latin-400.css'
import './style.css'
import './appearance.css'
import './motion.css'
import {catalog,clockText,modes,projectTimer,quoteFor,liveStreak} from './appearance'
import {Backdrop,useSceneLibrary} from './scene-media'
import {Flip,Tallies,TimerDisplay,typeStyle} from './Display'
import {useAppearance,useFeedback} from './use-appearance'
import {armAudio,useCapabilities} from './capabilities'
import {dayOf} from './ledger'
import AudioPanel,{useWorkspaceAudio} from './AudioPanel'
import SharePanel from './SharePanel'
import WorkspaceIcon from './WorkspaceIcon'
import {focusDuration} from './focus-duration'
const AppearancePanel=lazy(()=>import('./AppearancePanel'))
const AccountPanel=lazy(()=>import('./AccountPanel'))
const RoomPanel=lazy(()=>import('./RoomPanel'))
import type {Task,Completion} from './tasks'
import {estimate} from './tasks'
import type {Ledger} from './ledger'
const Tasks=lazy(()=>import('./TaskPanel'))
const Notebook=lazy(()=>import('./Notebook'))
const Stats=lazy(()=>import('./Stats'))

const views=modes
const route=()=>views.find(v=>v.toLowerCase()===location.hash.slice(1))??'Home'
const mmss=(ms:number,up=false)=>{
  const seconds=(up?Math.floor:Math.ceil)(Math.max(0,ms)/1000)
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
type PanelPosition={scroll:number,focus:HTMLElement|null}
function onBackdrop(event:React.MouseEvent<HTMLDialogElement>){
  const dialog=event.currentTarget
  if(event.target!==dialog)return false
  const bounds=dialog.getBoundingClientRect()
  return event.clientX<bounds.left||event.clientX>=bounds.right||event.clientY<bounds.top||event.clientY>=bounds.bottom
}
type ModalProps={
  title:string
  close:()=>void
  children:React.ReactNode
  layout?:'center'|'tool'|'wide'|'workspace-menu'|'scene-menu'
  position?:PanelPosition
  dismiss?:()=>void
  active?:boolean
  contentKey?:number
}
function Modal({title,close,children,layout='center',position,dismiss=close,active=true,contentKey}:ModalProps){
  const ref=useRef<HTMLDialogElement>(null)
  const backdropPress=useRef(false)
  useLayoutEffect(()=>{
    if(!active)return
    const el=ref.current!,invoker=document.activeElement
    el.showModal()
    return()=>{
      backdropPress.current=false
      el.close()
      if(invoker instanceof HTMLElement&&invoker.isConnected)invoker.focus({preventScroll:true})
    }
  },[active])
  useLayoutEffect(()=>{
    const el=ref.current
    if(!active||!el)return
    if(position?.focus&&el.contains(position.focus)){
      position.focus.focus({preventScroll:true})
    }else if(!el.contains(document.activeElement))el.querySelector('button')?.focus()
    el.scrollTop=position?.scroll??0
  },[active,title,position])
  return <dialog ref={ref} inert={!active} className={'panel panel--'+layout} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();close()}}
    onPointerDown={e=>{backdropPress.current=e.isPrimary&&e.button===0&&onBackdrop(e)}}
    onPointerCancel={()=>{backdropPress.current=false}}
    onClick={e=>{
      const dismissFromBackdrop=backdropPress.current&&e.detail>0&&onBackdrop(e)
      backdropPress.current=false
      if(dismissFromBackdrop)dismiss()
    }}>
    <header><h2 id="dialog-title">{title}</h2><button aria-label="Close dialog" onClick={close}>×</button></header>
    <React.Fragment key={contentKey}>{children}</React.Fragment></dialog>
}
function ModalPresence({children}:{children:React.ReactElement<ModalProps>|null}){
  const last=useRef<React.ReactElement<ModalProps>|null>(null)
  const contentKey=useRef(0)
  const [,refresh]=useState(0)
  useLayoutEffect(()=>{
    if(children){last.current=React.cloneElement(children,{contentKey:contentKey.current});return}
    if(!last.current)return
    contentKey.current++
    const remove=()=>{last.current=null;refresh(n=>n+1)}
    if(!CSS.supports('overlay','auto')||!matchMedia('(prefers-reduced-motion: no-preference)').matches){remove();return}
    // Keep the closed, inert dialog painted through its 120 ms CSS exit.
    const timer=window.setTimeout(remove,140)
    return()=>window.clearTimeout(timer)
  },[children])
  return children?React.cloneElement(children,{contentKey:contentKey.current}):last.current&&React.cloneElement(last.current,{active:false})
}
function studyPlan(goal:number|undefined,focus:number|undefined){
  if(!goal||!Number.isSafeInteger(goal)||goal<1)return ''
  if(focus===undefined)return goal+' min goal · Choose a timed mode to calculate sessions.'
  if(!Number.isInteger(focus)||focus<1||focus>1440)return ''
  const count=Math.ceil(goal/focus),last=goal%focus
  return goal+' min goal · '+count+' focus '+(count===1?'session':'sessions')+' at '+focus+' min'+(last?' ('+last+' min needed in the last session)':'')
}
function Editor({config,goal,active,close}:{config:Config,goal?:number,active:boolean,close:()=>void}){
  const [draft,set]=useState(config)
  const [target,setTarget]=useState(goal?.toString()??''),[error,setError]=useState('')
  const lengths=Object.entries(draft.minutes)
  return <form onSubmit={async e=>{e.preventDefault();try{await saveTimerSettings(draft,target?Number(target):undefined);close()}catch(e){setError(String(e))}}}>
    {active&&<p>These settings apply the next time you start a session.</p>}
    <label>Timer mode<select value={draft.mode} onChange={e=>set({...preset(e.target.value as Mode),priority:draft.priority})}>{Object.keys(defaults).filter(m=>m!=='ETA').map(m=><option key={m}>{m}</option>)}</select></label>
    <p className="timer-plan-summary">{draft.mode==='Stopwatch'?'Count up until you end the session.':lengths.every(([,minutes])=>minutes>0)&&lengths.map(([name,minutes])=>name+' '+minutes+' min').join(' · ')}</p>
    {lengths.map(([name,value])=><label key={name}>{name} minutes<input type="number" min="1" max="1440" step="1" required value={value||''} onChange={e=>set({...draft,minutes:{...draft.minutes,[name]:Number(e.target.value)}})}/></label>)}
    {draft.mode!=='Stopwatch'&&<label className="check"><input type="checkbox" checked={draft.auto} onChange={e=>set({...draft,auto:e.target.checked})}/>{draft.mode==='Countdown'?'Repeat countdown':'Start next phase automatically'}</label>}
    <label>Study goal in minutes (optional)<input type="number" min="1" max={Number.MAX_SAFE_INTEGER} step="1" value={target} onChange={e=>setTarget(e.target.value)}/></label>
    <output aria-live="polite">{studyPlan(Number(target),draft.minutes.Focus)}</output>
    <label>Session priority<input maxLength={160} value={draft.priority} onChange={e=>set({...draft,priority:e.target.value})} placeholder="Optional"/></label>
    {error&&<p role="alert">{error}</p>}<button className="primary">Apply settings</button></form>
}
function App(){
  const audio=useWorkspaceAudio()
  const [accountStatus,setAccountStatus]=useState('Opening sync')
  useEffect(()=>{
    if(!db.uid)return
    let alive=true
    const poll=async()=>{const {sync}=await import('./sync/account');if(alive&&sync)setAccountStatus(sync.status)}
    void poll();const timer=setInterval(poll,1000)
    return()=>{alive=false;clearInterval(timer)}
  },[])
  const [setupHash,setSetupHash]=useState(()=>location.hash.startsWith('#setup=')?location.hash:'')
  const [invite,setInvite]=useState(()=>location.hash.startsWith('#room=')?location.hash.slice(6):null)
  const [w,setW]=useState(initial), [history,setHistory]=useState<Session[]>([]),[ready,setReady]=useState(false)
  const [tasks,setTasks]=useState<Task[]>([]),[completions,setCompletions]=useState<Completion[]>([])
  const [view,setView]=useState(route),[now,setNow]=useState(Date.now),[panel,setPanel]=useState(''),[error,setError]=useState('')
  const quote=w.showQuote!==false
  useEffect(()=>{
    const sub=liveQuery(()=>db.transaction('r',[db.workspace,db.history,db.tasks,db.completions],async()=>({w:await read(),h:await db.history.orderBy('ended').reverse().toArray(),tasks:await db.tasks.toArray(),facts:await db.completions.toArray()}))).subscribe({
      next:x=>{setW(x.w);setHistory(x.h);setTasks(x.tasks);setCompletions(x.facts);setReady(true)},error:e=>setError(String(e))
    })
    const navigate=()=>{setSetupHash(location.hash.startsWith('#setup=')?location.hash:'');setInvite(location.hash.startsWith('#room=')?location.hash.slice(6):null);setView(route())}, tick=()=>setNow(Date.now())
    addEventListener('hashchange',navigate);document.addEventListener('visibilitychange',tick)
    const id=setInterval(tick,250)
    return()=>{sub.unsubscribe();removeEventListener('hashchange',navigate);document.removeEventListener('visibilitychange',tick);clearInterval(id)}
  },[])
  const active=w.active, config=active?.config??w.config
  const send=(intent:Intent,c?:Config,phase?:string)=>{if(intent==='start'||intent==='resume')armAudio();return change(w.revision,intent,c,phase).catch(e=>setError(String(e)))}
  const deadline=!!active&&due(active,now)
  useEffect(()=>{if(deadline)void send('tick')},[deadline,w.revision])
  useEffect(()=>{
    if(active?.idle==null)return
    let last=0
    const activity=(event:Event)=>{
      if(event.target instanceof Element && event.target.closest('button,a,input,select'))return
      if(Date.now()-last>=5000){last=Date.now();void send('activity')}
    }
    document.addEventListener('keydown',activity);document.addEventListener('pointerup',activity)
    return()=>{document.removeEventListener('keydown',activity);document.removeEventListener('pointerup',activity)}
  },[active?.idle,w.revision])
  const mode=config.mode, phase=active?current(active).phase:'Focus'
  const model=projectTimer(active,config,now)
  const goFocus=()=>{location.hash='focus'}
  const play=()=>{if(active)void send(active.anchor===null?'resume':'pause');else{void send('start',config);goFocus()}}
  const playLabel=active?(active.anchor!==null?'Pause':active.idle===null?'Resume':'Start phase'):'Start focus'
  const recapId=panel.startsWith('recap/')?panel.slice(6):panel===''?w.recap:undefined
  const recap=history.find(s=>s.id===recapId)
  const close=()=>{setPanel('');if(setupHash||invite!==null){window.history.replaceState(null,'',location.pathname+location.search);setSetupHash('');setInvite(null)}else if(!panel&&w.recap)void send('done')}
  const date=new Date(now), hour=date.getHours()
  const metrics=recap?totals(recap):null
  const zone=w.zone??history.at(-1)?.zone??Intl.DateTimeFormat().resolvedOptions().timeZone
  const reportingDate=date.toLocaleDateString('en-CA',{timeZone:zone})
  const ledger=useMemo<Ledger>(()=>({version:1,scoreVersion:1,asOf:Date.now(),zone,sessions:history,completions}),[history,completions,zone,reportingDate,panel])
  const currentTask=tasks.find(t=>t.id===w.currentTask)
  const continueConfig=recap?.config.mode==='ETA'&&(!currentTask||!estimate(currentTask,tasks))?w.config:recap?.config
  const statsTrail=useRef<{panel:string,position:PanelPosition}[]>([])
  const [statsPosition,setStatsPosition]=useState<PanelPosition>()
  const drillIntoStats=useCallback((next:string)=>{
    const dialog=document.querySelector('dialog[open]')
    const focus=document.activeElement
    statsTrail.current.push({panel,position:{scroll:dialog?.scrollTop??0,focus:focus instanceof HTMLElement?focus:null}})
    setStatsPosition(undefined)
    setPanel(next)
  },[panel])
  const closeStats=()=>{
    const previous=statsTrail.current.pop()
    if(previous){
      setStatsPosition(previous.position)
      setPanel(previous.panel)
    }else close()
  }
  const openRecap=useCallback((id:string)=>drillIntoStats('recap/'+id),[drillIntoStats])
  const {look,uploads,error:appearanceError,hydrated:lookReady}=useAppearance(view)
  const scenes=useSceneLibrary(uploads)
  const assigned=scenes.find(s=>s.id===look.scene[view]),scene=assigned??catalog[0]
  const caps=useCapabilities(look,model,currentTask?.title||config.priority)
  const workspaceCenter=useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    if(caps.reduced)return
    const animation=workspaceCenter.current?.querySelectorAll<HTMLElement>('.eyebrow,h1,.actions,.phase,.study-goal')
    const fades=Array.from(animation??[],el=>el.animate([{opacity:.4},{opacity:1}],{duration:220,easing:'ease-out'}))
    return()=>fades.forEach(fade=>fade.cancel())
  },[view,caps.reduced])
  const feedback=useFeedback(active,history,zone,look)
  const [clear,setClear]=useState(false)
  useEffect(()=>{
    if(!clear)return
    const restore=()=>setClear(false)
    window.addEventListener('focus',restore,{once:true})
    for(const event of ['pointermove','pointerdown','focusin','keydown'])document.addEventListener(event,restore,{once:true})
    return()=>{window.removeEventListener('focus',restore);for(const event of ['pointermove','pointerdown','focusin','keydown'])document.removeEventListener(event,restore)}
  },[clear])
  const hasElapsed=active?.anchor!=null&&now>active.anchor
  const dayStreak=useMemo(()=>look.streak?liveStreak(history,active,now,zone):0,[look.streak,history,active,reportingDate,hasElapsed,zone])
  const greeting=look.greeting==='Generic'?'Welcome':'Good '+(hour<12?'morning':hour<18?'afternoon':'evening')
  const inStats=panel==='stats'||panel==='history'||panel.startsWith('recap/')
  const recapContent=recap&&metrics&&<>
    <section className="detail-card stats-summary">
      <div><h3>{recap.config.priority||recap.config.mode}</h3><strong>{focusDuration(metrics.work)}</strong>
      <p>Focus time · {new Date(recap.started).toLocaleString()}</p></div>
    </section>
    {feedback&&w.recap===recap.id&&<p role="status" className="focus-finished">{feedback}</p>}
    <dl className="metric-grid">{[['Focus time',mmss(metrics.work,true)],['Break time',mmss(metrics.rest,true)],['Completed focus timers',metrics.completed],['Tasks checked',metrics.tasks],['Day streak',streak(history,recap.ended!,recap.zone)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <p>Saved on this device</p><div className="actions">{!active&&<button className="primary" onClick={()=>{statsTrail.current=[];setPanel('');goFocus();void send('start',continueConfig)}}>Continue</button>}<button onClick={inStats?closeStats:close}>{inStats?'Back':'Done'}</button></div>
  </>
  return <main className={'workspace '+view.toLowerCase()+(clear?' clear-mode':'')+(scene.category==='Uploads'?' custom-scene':'')}>
    <Backdrop key={scene.id} scene={scene} upload={uploads.find(s=>s.id===scene.id)} motion={look.animate&&caps.visible&&!caps.reduced} opacity={look.opacities[scene.id]??1}/>
    <div className="scene-scrim" aria-hidden="true"/>
    <header className="mast"><div className="brand"><img src="./mark.svg" alt=""/>procus</div>
    <button className="device profile-trigger" aria-label="Your workspace" title={db.uid?'Account workspace':'Guest workspace'} aria-haspopup="dialog" onClick={()=>setPanel('workspace')}><WorkspaceIcon name="Account"/></button></header>
    {((view==='Home'&&quote)||(view==='Focus'&&look.quoteFocus))&&<aside className="quote">“{quoteFor(look.quoteGroup,dayOf(now,zone))}”</aside>}
    <section ref={workspaceCenter} className="center" aria-label={view+' workspace'}>
    {view==='Home'?<>
      <div className="eyebrow">{date.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</div>
      {look.greeting!=='Hidden'&&<h1>{greeting}{look.name?', '+look.name:'.'}</h1>}
      <div className="home-clock" style={{...typeStyle(look),'--characters':clockText(date,look).length} as React.CSSProperties}><span>{look.flipClock?<Flip text={clockText(date,look)}/>:clockText(date,look)}</span></div>
      <div className="actions"><button className="primary" disabled={!ready} onClick={active?goFocus:play}>{active?'Return to focus':'Start focus'} <b aria-hidden="true">→</b></button>
      <button disabled={!ready} onClick={()=>setPanel('settings')}>Timer settings</button></div>
    </>:<>
      <div className="eyebrow">{view==='Ambient'?'Ambient':mode} <span> / </span> {phase}</div>
      <h1>{view==='Ambient'?scene.name:currentTask?.title||config.priority||'Focus time'}</h1>
      <div className="workspace-timer" style={{...typeStyle(look),'--characters':model.text.length} as React.CSSProperties}><TimerDisplay style={look.renderer} digits={look.digits} model={model}/></div>
      {view==='Focus'&&active&&look.progress&&model.fraction!==null&&<progress aria-label="Phase progress" max={1} value={model.fraction}/>}
      {view==='Focus'&&active&&<Tallies theme={look.tally} count={active.segments.filter(s=>s.phase==='Focus'&&s.completed).length}/>}
      <div className="actions"><button className="primary" disabled={!ready} onClick={play}>{playLabel}</button>
      {view==='Focus'&&<button disabled={!ready} onClick={()=>setPanel('settings')}>Timer settings</button>}
      {view==='Focus'&&active&&<><button onClick={()=>send('reset')}>Reset</button>{phases(config).length>1&&<button onClick={()=>send('skip')}>Skip</button>}<button onClick={()=>send('end')}>End session</button></>}</div>
      {active&&view==='Focus'&&phases(config).length>1&&<label className="phase">Phase <select value={phase} onChange={e=>send('phase',undefined,e.target.value)}>{phases(config).map(p=><option key={p}>{p}</option>)}</select></label>}
    </>}
    {!clear&&view!=='Ambient'&&w.studyGoalMinutes&&<small className="study-goal">{active&&'Session plan · '}{studyPlan(w.studyGoalMinutes,w.config.minutes.Focus)}</small>}
    </section>
    {look.streak&&<small className="dashboard-streak">{dayStreak} day streak</small>}
    {feedback&&!recap&&<p role="status" className="focus-finished">{feedback}</p>}
    <footer className="workspace-footer">
      <button className="scene" aria-label={'Current scene: '+scene.name} aria-haspopup="dialog" onClick={()=>setPanel('scene')}><strong>{scene.name}</strong>{!assigned&&<small>Using a fallback scene</small>}</button>
      <nav className="workspace-dock" aria-label="Workspace">
        {(['Home','Focus'] as const).map(name=><a key={name} href={'#'+name.toLowerCase()} aria-current={view===name?'page':undefined} aria-label={name} title={name}><WorkspaceIcon name={name}/><span aria-hidden="true">{name}</span></a>)}
        {([['Tasks','tasks'],['Audio','audio'],['Notes','notebook'],['Stats','stats']] as const).map(([name,id])=><button key={id} aria-label={name} aria-haspopup="dialog" aria-expanded={id==='stats'?inStats:panel===id} title={name} onClick={()=>{if(id==='stats'){statsTrail.current=[];setStatsPosition(undefined)}setPanel(id)}}><WorkspaceIcon name={name}/><span aria-hidden="true">{name}</span></button>)}
      </nav>
    </footer>
    {(error||appearanceError)&&<div className="error" role="alert">{error||appearanceError} <button onClick={()=>location.reload()}>Retry</button></div>}
    <ModalPresence>{setupHash||panel==='share setup'?<Modal title="Share setup" close={close}>{ready&&lookReady&&audio.hydrated?<SharePanel key={setupHash} hash={setupHash} config={w.config} home={quote} look={look} audio={audio.audio} close={close}/>:<p>{audio.error||appearanceError||error||'Loading local settings…'}</p>}</Modal>
    :invite!==null||panel==='rooms'?<Modal title="Rooms" close={close}><Suspense fallback={<p>Opening rooms…</p>}><RoomPanel key={invite} invite={invite} close={close}/></Suspense></Modal>
    :panel==='workspace'?<Modal title="Your workspace" close={close} layout="workspace-menu">
      <p>{db.uid?'Signed in':'Guest workspace'} · {caps.online?(db.uid?accountStatus.split(' · ')[0]:'Saved on this device'):'Offline'}</p>
      <div className="panel-menu">
        {([['Account and data','account'],['Appearance','appearance'],['Rooms','rooms'],['Share setup','share setup'],['Help','help']] as const).map(([label,id])=><button key={id} onClick={()=>setPanel(id)}>{label}</button>)}
      </div>
    </Modal>
    :panel==='scene'?<Modal title={scene.name} close={close} layout="scene-menu"><div className="panel-menu">
      <button onClick={()=>setPanel('scenes')}>Change scene</button>
      <a href="#ambient" onClick={close}>Enter ambient view</a>
    </div></Modal>
    :panel==='account'?<Modal title="Account and data" close={close}><Suspense fallback={<p>Opening account settings…</p>}><AccountPanel/></Suspense></Modal>
    :panel==='audio'?<Modal title="Audio" close={close} layout="tool"><AudioPanel controls={audio} online={caps.online}/></Modal>
    :inStats?<Modal title={panel==='stats'?'Stats':panel==='history'?'Session history':'Session recap'} close={closeStats} dismiss={close} layout="wide" position={statsPosition}>
      <div hidden={panel!=='stats'}><Suspense fallback={<p>Loading your activity…</p>}>
        {ready&&<>{db.uid&&accountStatus!=='Synced'&&<p role="status">Showing downloaded history · {accountStatus}</p>}<Stats ledger={ledger} open={openRecap}/><button onClick={()=>drillIntoStats('history')}>All session history</button></>}
      </Suspense></div>
      {statsTrail.current.some(entry=>entry.panel==='history')||panel==='history'?<section className="detail-card" hidden={panel!=='history'}>
        {history.length?history.map(s=><button className="history-row" key={s.id} onClick={()=>openRecap(s.id)}>{s.config.priority||s.config.mode}<small>{new Date(s.started).toLocaleString()} · {focusDuration(totals(s).work)} focus</small></button>):<p>Your completed sessions will appear here.</p>}
        <button onClick={closeStats}>Back to Stats</button>
      </section>:null}
      {panel.startsWith('recap/')&&(recapContent??<p>This session is unavailable.</p>)}
    </Modal>
    :recapContent?<Modal title="Session recap" close={close}>{recapContent}</Modal>
    :panel==='settings'?<Modal title="Timer settings" close={close}><Editor config={w.config} goal={w.studyGoalMinutes} active={!!active} close={close}/></Modal>
    :caps.mini?<Modal title="Narrow timer" close={()=>caps.setMini(false)}><p>{phase}{look.pipTask&&config.priority?' · '+config.priority:''}</p><div style={typeStyle(look)}><TimerDisplay model={model} style="Digits"/></div><button onClick={play}>{playLabel}</button></Modal>
    :panel==='appearance'||panel==='scenes'?<Modal title="Appearance" close={close} layout="wide"><Suspense fallback={<p>Loading settings…</p>}><AppearancePanel initialSection={panel==='scenes'?'Scenes':undefined} view={view} model={model} look={look} scenes={scenes} uploads={uploads} caps={caps} homeQuote={quote} openTimer={()=>setPanel('settings')} toggleQuote={()=>void send('quote')} clear={()=>{close();setClear(true)}}/></Suspense></Modal>
    :panel==='tasks'||panel==='notebook'?<Modal title={panel==='tasks'?'Tasks':'Notes'} close={close} layout="tool">
      <Suspense fallback={<p>Opening your workspace…</p>}>{!ready?<p>Loading your workspace…</p>:panel==='tasks'?<Tasks tasks={tasks} w={w} history={history} now={now} startETA={()=>{void send('start',preset('ETA'));close();goFocus()}}/>:<Notebook/>}</Suspense></Modal>
    :panel==='help'?<Modal title="How can we help?" close={close}>
      <div className="help-topics">
      <details><summary>How do I start a session?</summary><p>Choose Start focus on Home. Open Timer settings to pick a mode and duration.</p></details>
      <details><summary>What happens when I reset the timer?</summary><p>Reset saves the time you already spent and prepares a fresh segment. Between phases, the session closes after 20 minutes of inactivity.</p></details>
      <details><summary>Where is my work saved?</summary><p>Guest work is saved on this device. {accountsEnabled&&'Sign in from Account and data to sync your workspace.'}</p></details>
      <details><summary>How do I use the keyboard?</summary><p>Use Tab and Shift+Tab to move, Enter or Space to activate buttons, and Escape to close panels.</p></details>
      </div>
      <p>Stillwater Basin and the Procus mark are original CC0 artwork. DM Sans and Space Mono use the SIL Open Font License.</p>
      <div className="links"><a href="./provenance.json" target="_blank" rel="noreferrer">Asset credits</a><a href="https://github.com/21Blix/procus/issues" target="_blank" rel="noreferrer">Feedback</a><a href="https://github.com/21Blix/procus/releases" target="_blank" rel="noreferrer">Releases</a></div>
    </Modal>:null}</ModalPresence>
  </main>
}
async function boot(){
  if(accountsEnabled&&localStorage.getItem(authMarker)){
    await (await import('./sync/account')).initializeAccount()
  }
  createRoot(document.getElementById('root')!).render(<App/>)
}
void boot().catch(e=>{document.getElementById('root')!.textContent='Account could not open. Reload to retry. '+String(e)})
if(import.meta.env.PROD && 'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.error)
