import {useState,useEffect} from 'react'
import {db} from './local'
import {download,exportBackup,importBackup} from './sync/backup'
import {accountsEnabled,authMarker,emulator,removalMarker} from './sync/config'
export default function AccountPanel(){
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const [removeLocal,setRemoveLocal]=useState(false)
  const [confirmed,setConfirmed]=useState<number>()
  const [status,setStatus]=useState('Local workspace'),[pending,setPending]=useState(0),[copies,setCopies]=useState(0),[confirm,setConfirm]=useState(false)
  useEffect(()=>{
    let alive=true
    async function refresh(){
      const [queued,conflicts,last]=await Promise.all([db.outbox.count(),db.conflicts.count(),db.syncMeta.get('confirmedAt')])
      const engine=db.uid?(await import('./sync/account')).sync:undefined
      if(alive){setPending(queued);setCopies(conflicts);setStatus(engine?.status??'Local workspace');setConfirmed(last?.value)}
    }
    void refresh();const timer=setInterval(refresh,500)
    return()=>{alive=false;clearInterval(timer)}
  },[])
  async function run(action:()=>Promise<unknown>){
    setBusy(true);setMessage('')
    try{await action()}catch(e){setMessage(String(e))}finally{setBusy(false)}
  }
  async function account(action:'signin'|'create'|'google'|'signout'|'reset'|'verify'){
    const api=await import('firebase/auth'),client=await import('./sync/firebase'),{auth}=client.firebase()
    if(action==='reset'){await api.sendPasswordResetEmail(auth,email);setMessage(emulator?'Reset message available in Auth emulator':'Check your email for password reset instructions.');return}
    if(action==='verify'){await api.sendEmailVerification(auth.currentUser!);setMessage(emulator?'Verification link available in Auth emulator':'Check your email for the verification link.');return}
    if(action==='signout'){await (await import('./sync/account')).sync?.stop();await api.signOut(auth)}
    else if(action==='google'){
      if(emulator)await api.signInWithCredential(auth,client.googleTestCredential(email))
      else await api.signInWithPopup(auth,new api.GoogleAuthProvider())
    }
    else if(action==='create')await api.createUserWithEmailAndPassword(auth,email,password)
    else await api.signInWithEmailAndPassword(auth,email,password)
    localStorage.setItem(authMarker,'1');location.reload()
  }
  return <fieldset className="account-panel" disabled={busy} aria-label="Account controls">
    {db.uid?<><section className="detail-card"><h3>Workspace sync</h3><p>{status} · {pending} pending · {copies} conflict copies</p>
      {confirmed&&<p>Last confirmed {new Date(confirmed).toLocaleString()}</p>}
      <button onClick={()=>run(async()=>{await (await import('./sync/account')).sync?.retry()})}>Sync now</button>
      <button onClick={()=>run(()=>account('verify'))}>Verify email</button></section>
      <section className="detail-card"><h3>Continue on another device</h3>
      <button onClick={()=>run(async()=>{await (await import('./sync/handoff')).offerTimer();setMessage('Paused timer ready for another device.')})}>Hand off active timer</button>
      <button onClick={()=>run(async()=>{await (await import('./sync/handoff')).receiveTimer();setMessage('Timer received. Resume from Focus.')})}>Receive paused timer</button></section>
    </>:accountsEnabled?<section className="detail-card"><h3>Sign in to sync</h3>{emulator&&<p>Local Auth and Firestore emulators · demo-procus</p>}
      <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {(['signin','create','google','reset'] as const).map((action,i)=><button key={action} onClick={()=>run(()=>account(action))}>{['Sign in','Create account',emulator?'Use Google emulator identity':'Continue with Google','Reset password'][i]}</button>)}
    </section>:<section className="detail-card"><h3>Guest workspace</h3><p>Your work is saved on this device. You can export a backup to keep a copy.</p></section>}
    <section className="detail-card"><h3>Backups and recovery</h3>
    <p>Backups include this device’s downloaded records and conflict copies. Active timers, uploaded files and device permissions stay local.</p>
    <button onClick={()=>run(async()=>download('procus-backup-v1.json',await exportBackup(db)))}>Export private backup</button>
    <label>Import private backup<input type="file" accept=".json" onChange={e=>{const file=e.target.files?.[0];if(file)void run(async()=>{
      const count=await importBackup(db,JSON.parse(await file.text()));setMessage('Imported '+count+' records. Replaced versions are retained in conflict copies.')
    })}}/></label>
    {copies>0&&<button onClick={()=>run(async()=>download('procus-conflicts.json',await db.conflicts.toArray()))}>Download conflict copies</button>}
    </section>
    {db.uid&&<section className="detail-card"><h3>Sign out and data removal</h3>
      <p>Signing out keeps queued edits in this account’s local database.</p>
      <button onClick={()=>run(()=>account('signout'))}>Sign out</button>
      <button onClick={()=>setRemoveLocal(!removeLocal)}>Remove this account from this device</button>
      {removeLocal&&<><p>This deletes local files and {pending} queued edits from this browser. Export a backup first to keep your downloaded records.</p>
      <button onClick={()=>run(async()=>{
        localStorage.setItem(removalMarker,db.uid!)
        await account('signout')
      })}>Confirm local removal and sign out</button></>}
      <button onClick={()=>setConfirm(!confirm)}>Erase account</button>{confirm&&<>
      <p>Erase all private records, queued work on this device and your account. An interrupted deletion can be resumed here.</p>
      <label>Confirm password for email accounts<input type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button onClick={()=>run(async()=>{await (await import('./sync/account')).eraseAccount(password,setMessage)})}>Confirm permanent erasure</button>
    </>}</section>}
    {message&&<p role="status">{message}</p>}
  </fieldset>
}
