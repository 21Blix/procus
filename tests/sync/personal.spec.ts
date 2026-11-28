import {test,expect,type Browser,type Page} from '@playwright/test'
const origin='http://127.0.0.1:4193'
const password='local-emulator-password'
async function device(browser:Browser){
  const context=await browser.newContext({baseURL:origin})
  await context.route('**/*',route=>{
    const u=new URL(route.request().url())
    return ['127.0.0.1','localhost'].includes(u.hostname)?route.continue():route.abort()
  })
  const page=await context.newPage()
  page.on('pageerror',e=>console.error(e.message))
  await page.goto('/');await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  return page
}
async function panel(p:Page){
  if(!await p.getByRole('dialog').count()){await p.locator('.device').click();await p.getByRole('button',{name:'Account and data',exact:true}).click()}
}
async function login(p:Page,email:string,create=false){
  await panel(p)
  await p.getByLabel('Email',{exact:true}).fill(email)
  await p.getByLabel('Password',{exact:true}).fill(password)
  await p.getByRole('button',{name:create?'Create account':'Sign in',exact:true}).click()
  await expect(p.locator('.device')).toHaveAttribute('title','Account workspace',{timeout:20000})
  await expect.poll(()=>status(p)).toMatch(/Synced|Sync pending|Quota limited|Erasure/)
}
async function status(p:Page){return p.evaluate(async()=>(await import('/test-harness.js')).sync?.status)}
async function counts(p:Page){return p.evaluate(async()=>(await import('/test-harness.js')).sync.counts)}
async function flush(p:Page){await p.evaluate(async()=>{await (await import('/test-harness.js')).sync.retry()})}
async function add(p:Page,n:number){
  await p.evaluate(async n=>{
    const {db}=await import('/test-harness.js')
    await db.tasks.bulkPut(Array.from({length:n},(_,i)=>({id:'task-'+i,title:'Text '+i,order:i,done:false,emoji:'',color:'Slate',minutes:0,parent:null})))
  },n)
}
async function size(p:Page){return p.evaluate(async()=>(await import('/test-harness.js')).db.tasks.count())}
const identity=()=>crypto.randomUUID()+'@procus.test'
test.afterEach(async({browser})=>{await Promise.all(browser.contexts().map(c=>c.close()))})
test('owner isolation, receipt replay, simultaneous edits, offline deletion and queued sign-out',async({browser})=>{
  const a=await device(browser),b=await device(browser),other=await device(browser),email=identity(),otherEmail=identity()
  await login(a,email,true);await login(other,otherEmail,true);await login(b,email)
  await add(a,3)
  await a.evaluate(async()=>{const {sync}=await import('/test-harness.js');sync.afterCommit=()=>{sync.afterCommit=undefined;throw Error('Lost acknowledgement')}})
  const before=await counts(a)
  await flush(a);await expect.poll(()=>status(a)).toContain('Lost acknowledgement')
  const after=await counts(a)
  console.log('three-record flush',Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]])))
  expect(after.writes-before.writes).toBe(5)
  await flush(a);expect((await counts(a)).writes).toBe(after.writes)
  await expect.poll(()=>size(b)).toBe(3);expect(await size(other)).toBe(0)
  const uid=await a.evaluate(async()=>(await import('/test-harness.js')).db.uid)
  const denied=await other.evaluate(async uid=>{
    const {firebase}=await import('/test-harness.js')
    const token=await firebase().auth.currentUser!.getIdToken()
    const url='http://127.0.0.1:8080/v1/projects/demo-procus/databases/(default)/documents/users/'+uid+'/data/tasks~task-0'
    const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'}
    return [(await fetch(url,{headers})).status,(await fetch(url,{method:'PATCH',headers,body:JSON.stringify({fields:{}})})).status]
  },uid)
  expect(denied).toEqual([403,403])
  await b.context().setOffline(true)
  await b.evaluate(async()=>{const {db}=await import('/test-harness.js');await db.tasks.update('task-0',{minutes:12});await db.tasks.update('task-1',{title:'Unsynced copy'})})
  await a.evaluate(async()=>{const {db}=await import('/test-harness.js');await db.tasks.update('task-0',{title:'Remote title'});await db.tasks.delete('task-1')})
  await flush(a)
  await panel(b);await b.getByRole('button',{name:'Sign out',exact:true}).click()
  await expect(b.locator('.device')).toHaveAttribute('title','Guest workspace');expect(await size(b)).toBe(0)
  await b.context().setOffline(false);await login(b,otherEmail);expect(await size(b)).toBe(0)
  await panel(b);await b.getByRole('button',{name:'Sign out',exact:true}).click();await expect(b.locator('.device')).toHaveAttribute('title','Guest workspace')
  await login(b,email);await flush(b);await flush(b)
  await expect.poll(()=>a.evaluate(async()=>(await import('/test-harness.js')).db.tasks.get('task-0'))).toMatchObject({minutes:12,title:'Remote title'})
  expect(await size(b)).toBe(2)
  expect(await b.evaluate(async()=>(await import('/test-harness.js')).db.conflicts.count())).toBeGreaterThan(0)
  await b.reload();await expect.poll(()=>status(b)).toBe('Synced')
  console.log('unchanged reopen',await counts(b));expect((await counts(b)).dataReads).toBe(0)
  await panel(b);await b.getByRole('button',{name:'Remove this account from this device'}).click()
  await b.getByRole('button',{name:'Confirm local removal and sign out'}).click()
  await expect(b.locator('.device')).toHaveAttribute('title','Guest workspace')
  expect(await b.evaluate(async uid=>(await indexedDB.databases()).some(d=>d.name==='procus.demo-procus.uid.'+uid),uid)).toBe(false)
})
test('paged bootstrap resumes after interruption and quota denial retains local changes',async({browser,request})=>{
  const owner=await device(browser),email=identity()
  await login(owner,email,true)
  const uid=await owner.evaluate(async()=>(await import('/test-harness.js')).db.uid)
  const historySize=(p:Page)=>p.evaluate(async()=>(await import('/test-harness.js')).db.history.count())
  // Fixture seeding uses the emulator-only admin REST credential, outside measured client operations.
  const root='projects/demo-procus/databases/(default)/documents'
  function seed(path:string,fields:any){return {update:{name:root+'/users/'+uid+'/'+path,fields}}}
  const write=async(writes:any[])=>{const res=await request.post('http://127.0.0.1:8080/v1/'+root+':commit',{headers:{Authorization:'Bearer owner'},data:{writes}});expect(res.status(),await res.text()).toBe(200)}
  for(let start=0;start<1000;start+=250){
    await write(Array.from({length:250},(_,i)=>{
      const id='fixture-'+(start+i),t=1700000000000+(start+i)*60000
      const data={id,started:t,ended:t+60000,zone:'UTC',anchor:null,idle:null,tasksChecked:[],config:{mode:'Stopwatch',minutes:{},priority:'',auto:false},segments:[{id:id+'/0',phase:'Focus',completed:true,spans:[{from:t,to:t+60000}]}]}
      return seed('data/history~'+id,{revision:{integerValue:'1'},schemaVersion:{integerValue:'1'},kind:{stringValue:'history'},key:{stringValue:id},deleted:{booleanValue:false},json:{stringValue:JSON.stringify(data)}})
    }))
  }
  await write([seed('sync/head',{revision:{integerValue:'1'},erasing:{booleanValue:false},writer:{stringValue:'seed'},sequence:{integerValue:'1'}})])
  await expect.poll(()=>historySize(owner),{timeout:25000}).toBe(1000)
  const fresh=await device(browser);await login(fresh,email)
  await expect.poll(()=>historySize(fresh),{timeout:25000}).toBe(1000)
  console.log('1000-record bootstrap',await counts(fresh))
  expect((await counts(fresh)).dataReads).toBe(1000)
  const b=await device(browser)
  await b.evaluate(()=>sessionStorage.setItem('interrupt-page','1'))
  await panel(b);await b.getByLabel('Email',{exact:true}).fill(email);await b.getByLabel('Password',{exact:true}).fill(password)
  await b.getByRole('button',{name:'Sign in',exact:true}).click()
  await expect(b.locator('.device')).toHaveAttribute('title','Account workspace')
  await expect.poll(()=>status(b)).toContain('Interrupted hydration')
  expect(await historySize(b)).toBe(128)
  await b.reload()
  await expect.poll(()=>historySize(b),{timeout:25000}).toBe(1000)
  expect((await counts(b)).dataReads).toBe(872)
  await b.evaluate(async()=>{const {sync}=await import('/test-harness.js');sync.beforeFlush=()=>{throw Object.assign(Error('quota fixture'),{code:'resource-exhausted'})}})
  await add(b,1);await flush(b);await expect.poll(()=>status(b)).toContain('Quota limited')
  expect(await b.evaluate(async()=>(await import('/test-harness.js')).db.outbox.count())).toBe(1)
  await b.evaluate(async()=>{(await import('/test-harness.js')).sync.beforeFlush=undefined})
  await flush(b);await expect.poll(()=>size(owner)).toBe(1)
})
test('preferences, provider favorites and completion history travel with the account',async({browser})=>{
  const a=await device(browser),b=await device(browser),email=identity()
  await login(a,email,true);await login(b,email)
  await a.evaluate(async()=>{
    const {db,read,defaultLook,silent}=await import('/test-harness.js')
    await db.workspace.put({...await read(),studyGoalMinutes:140})
    await db.look.put({id:'guest',value:{...defaultLook,size:'Large',notify:true}})
    await db.audio.put({id:'guest',value:{...silent,levels:{rain:0.4},favorites:['https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC']}})
    await db.completions.put({id:'complete-A',taskId:'A',at:100,active:true,sessionId:null,changes:[{at:100,active:true}]})
  })
  await flush(a)
  await expect.poll(()=>b.evaluate(async()=>{
    const {db,read}=await import('/test-harness.js')
    const look=(await db.look.get('guest'))?.value,audio=(await db.audio.get('guest'))?.value
    return [(await read()).studyGoalMinutes,look?.size,!!look?.notify,audio?.levels.rain,audio?.favorites[0],await db.completions.count()]
  })).toEqual([140,'Large',false,0.4,'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',1])
})
test('Google emulator identity and one listener across sibling tabs',async({browser})=>{
  const p=await device(browser);await panel(p)
  await p.getByLabel('Email',{exact:true}).fill(identity())
  await p.getByRole('button',{name:'Use Google emulator identity'}).click()
  await expect(p.locator('.device')).toHaveAttribute('title','Account workspace',{timeout:20000})
  await expect.poll(()=>status(p)).toBe('Synced')
  expect(await p.evaluate(async()=>(await import('/test-harness.js')).firebase().auth.currentUser.providerData[0].providerId)).toBe('google.com')
  const sibling=await p.context().newPage();await sibling.goto(origin)
  await expect(sibling.locator('.device')).toHaveAttribute('title','Account workspace')
  expect((await counts(p)).attaches+(await counts(sibling)).attaches).toBe(1)
  await p.close();await expect.poll(()=>counts(sibling)).toMatchObject({attaches:1})
})
test('IndexedDB lease elects a replacement when Web Locks are unavailable',async({browser})=>{
  const p=await device(browser)
  await p.context().addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}))
  await p.reload();await login(p,identity(),true)
  const sibling=await p.context().newPage();await sibling.goto(origin)
  await expect(sibling.locator('.device')).toHaveAttribute('title','Account workspace')
  expect((await counts(sibling)).attaches).toBe(0)
  await p.close()
  await expect.poll(()=>counts(sibling),{timeout:16000}).toMatchObject({attaches:1})
  await add(sibling,1);await flush(sibling)
  expect((await counts(sibling)).writes).toBeGreaterThanOrEqual(3)
})
test('portable backup, concurrent note variants, timer handoff and resumable erasure',async({browser,request})=>{
  const a=await device(browser),b=await device(browser),email=identity()
  await login(a,email,true);await login(b,email)
  async function note(p:Page,text:string){
    await p.evaluate(async text=>{const {db}=await import('/test-harness.js')
      await db.notes.put({id:'main',revision:1,updated:Date.now(),content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text}]}]}})
    },text)
  }
  const baseline='Night study 🌙'.repeat(3000)
  await note(a,baseline);await flush(a)
  await expect.poll(()=>b.evaluate(async()=>(await (await import('/test-harness.js')).db.notes.get('main'))?.content.content[0].content[0].text===('Night study 🌙'.repeat(3000)))).toBe(true)
  await b.context().setOffline(true);await note(b,'Device B');await note(a,'Device A');await flush(a)
  await b.context().setOffline(false);await flush(b)
  await expect.poll(()=>b.evaluate(async()=>(await import('/test-harness.js')).db.notes.count())).toBeGreaterThan(1)
  const backup=await b.evaluate(async()=>{
    const {db}=await import('/test-harness.js');return (await import('/test-harness.js')).exportBackup(db)
  })
  expect(JSON.stringify(backup)).toContain('Device A');expect(JSON.stringify(backup)).toContain('Device B')
  const guest=await device(browser)
  await guest.evaluate(async backup=>{const {db}=await import('/test-harness.js');await (await import('/test-harness.js')).importBackup(db,backup)},backup)
  expect(await guest.evaluate(async()=>(await import('/test-harness.js')).db.notes.count())).toBeGreaterThan(1)
  await a.getByRole('button',{name:'Start focus',exact:true}).click();await panel(a)
  await a.getByRole('button',{name:'Hand off active timer'}).click()
  await expect(a.getByText('Paused timer ready for another device.')).toBeVisible()
  await panel(b);await b.getByRole('button',{name:'Receive paused timer'}).click()
  await expect(b.getByText('Timer received. Resume from Focus.')).toBeVisible()
  for(const p of [a,b])console.log('timer handoff',await p.evaluate(async()=>(await import('/test-harness.js')).handoffCounts))
  const uid=await a.evaluate(async()=>(await import('/test-harness.js')).db.uid)
  await b.context().close()
  const interrupted=await a.evaluate(async password=>{
    const {eraseAccount}=await import('/test-harness.js')
    try{await eraseAccount(password,msg=>{if(msg.includes('data records'))throw Error('Test interruption')})}catch(e){return String(e)}
  },password)
  expect(interrupted).toContain('Test interruption')
  console.log('interrupted erasure',await a.evaluate(async()=>(await import('/test-harness.js')).eraseCounts))
  await a.reload();await panel(a);await a.getByRole('button',{name:'Erase account',exact:true}).click()
  await a.getByLabel('Confirm password for email accounts').fill(password)
  await a.getByRole('button',{name:'Confirm permanent erasure'}).click()
  await expect(a.locator('.device')).toHaveAttribute('title','Guest workspace',{timeout:25000})
  console.log('resumed erasure',await a.evaluate(()=>JSON.parse(sessionStorage.getItem('procus.last-erasure-counts')!)))
  for(const kind of ['data','receipts','handoffs','chunks']){
    const res=await request.get('http://127.0.0.1:8080/v1/projects/demo-procus/databases/(default)/documents/users/'+uid+'/'+kind,{headers:{Authorization:'Bearer owner'}})
    expect((await res.json()).documents??[]).toEqual([])
  }
})
