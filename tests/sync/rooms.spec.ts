import {expect,test,type Browser,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const origin='http://127.0.0.1:4193'
const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true})
async function device(browser:Browser){
  const c=await browser.newContext()
  await c.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort())
  const p=await c.newPage();await p.goto(origin)
  return p
}
async function login(p:Page){
  {await p.locator('.device').click();await p.getByRole('button',{name:'Account and data',exact:true}).click()}
  await p.getByLabel('Email',{exact:true}).fill(crypto.randomUUID()+'@room.test')
  await p.getByLabel('Password',{exact:true}).fill('emulator-room-password')
  await button(p,'Create account').click()
  await expect(p.locator('.device')).toHaveAttribute('title','Account workspace')
}
async function host(p:Page){
  await login(p);await button(p,'Your workspace').click();await button(p,'Rooms').click()
  await p.getByLabel('Room name').fill('Evening study')
  await button(p,'Create room').click()
  await expect(button(p,'Start room timer')).toBeEnabled({timeout:15000})
  return p.getByLabel('Invitation link').inputValue()
}
async function join(p:Page,url:string){
  await p.goto(url);await button(p,'Join room').click()
  await expect(p.getByText('Connected',{exact:true})).toBeVisible({timeout:15000})
}
const count=(p:Page)=>p.evaluate(async()=>({...((await import('/test-harness.js')).operations)}))
test.afterEach(async({browser})=>{await Promise.all(browser.contexts().map(c=>c.close()))})
test('eight real room listeners, calibrated account and guests, 25 virtual minutes',async({browser},info)=>{
  test.setTimeout(180000)
  const a=await device(browser),url=await host(a),id=new URL(url).hash.slice(6)
  const b=await device(browser);await login(b)
  const pages=[a,b,...await Promise.all(Array.from({length:6},()=>device(browser)))]
  // Give the signed-in late joiner a device clock eight hours ahead before calibration.
  await b.context().addInitScript(()=>{window.roomVirtualTime=8*3600000})
  await b.reload()
  await Promise.all(pages.slice(1).map(p=>join(p,url)))
  const dataDir='test-results-sync/captures';await mkdir(dataDir,{recursive:true})
  await a.getByRole('dialog').screenshot({path:dataDir+'/host.png'})
  await pages[2].getByRole('dialog').screenshot({path:dataDir+'/guest.png'})
  const trace:any[]=[]
  async function event(label:string){
    const meters=await Promise.all(pages.map(count)),total:Record<string,number>={}
    for(const m of meters)for(const [k,v] of Object.entries(m))total[k]=(total[k]??0)+Number(v)
    trace.push({label,total});return total
  }
  const joined=await event('created, eight listeners calibrated')
  expect(joined).toMatchObject({writes:2,attaches:8,deliveries:8,calibrationReads:8})
  await button(a,'Start room timer').click()
  for(const p of pages)await expect(p.getByText('Focus · running')).toBeVisible()
  const started=await event('host start')
  expect(started.writes-joined.writes).toBe(1);expect(started.transactionReads-joined.transactionReads).toBe(1)
  expect(started.deliveries-joined.deliveries).toBe(8)
  // Advance the shared monotonic projection; Firestore and the real network remain online.
  let previous=0
  for(const minutes of [5,15,25]){
    const fired=await Promise.all(pages.map(p=>p.evaluate(delta=>window.advanceRoomTime(delta),(minutes-previous)*60000)))
    expect(Math.min(...fired)).toBeGreaterThanOrEqual((minutes-previous)*60*4)
    previous=minutes
    await expect.poll(()=>a.getByLabel('Room time').textContent()).toMatch(minutes===25?/^0:00$/:minutes===15?/^(9:|10:00)/:/^(19:|20:00)/)
    const current=await event('virtual minute '+minutes);expect(current).toEqual(started)
  }
  for(const p of pages)await expect(p.getByText('Waiting for host to advance the phase.')).toBeVisible()
  await button(a,'Skip phase').click();await expect(b.getByText('Break · running')).toBeVisible()
  await event('host skip')
  const seconds=async(p:Page)=>{const [m,s]=(await p.getByLabel('Room time').innerText()).split(':').map(Number);return m*60+s}
  // The virtual interval ends here; align device clocks back to their calibrated basis.
  await Promise.all(pages.map((p,i)=>p.evaluate(v=>window.roomVirtualTime=v,i===1?8*3600000:0)))
  await expect.poll(()=>seconds(a)).toBeLessThanOrEqual(297)
  const late=await device(browser)
  await late.context().addInitScript(()=>{window.roomVirtualTime=-5*3600000})
  await late.reload();await join(late,url)
  await expect.poll(async()=>Math.abs(await seconds(b)-await seconds(late))).toBeLessThanOrEqual(2)
  console.log('Late observer',await count(late),'drift seconds',Math.abs(await seconds(b)-await seconds(late)))
  await late.context().close()
  await button(a,'Pause room timer').click();await expect(b.getByText('Break · paused')).toBeVisible()
  await event('host pause')
  await button(a,'Resume room timer').click();await expect(b.getByText('Break · running')).toBeVisible()
  await event('host resume')
  // An old host's expected revision never overwrites a newer command.
  const stale=await a.evaluate(async id=>{const h=await import('/test-harness.js');const c=await h.identify(h.db.uid)
    try{await h.commandRoom(c,id,1,'end',{offset:0,uncertainty:0})}catch(e){return String(e)}},id)
  expect(stale).toContain('Stale command')
  await event('rejected stale revision')
  const guest=pages[2];await guest.context().setOffline(true)
  await expect(guest.getByText(/Room disconnected/)).toBeVisible()
  await guest.context().setOffline(false);await expect(guest.getByText('Connected',{exact:true})).toBeVisible()
  await event('skip, pause, resume, stale command and guest reconnect')
  await button(a,'End room').click();await expect(b.getByText(/Room ended\. Return/)).toBeVisible()
  await expect(a.getByText('Room closed and invitation removed.')).toBeVisible()
  await event('end and cleanup')
  console.log('ROOM TRACE',JSON.stringify(trace));await info.attach('room-operations.json',{body:JSON.stringify(trace,null,2),contentType:'application/json'})
})

test('invite boundaries, leader takeover, missing host, expiry and independent solo work',async({browser,request})=>{
  const a=await device(browser),url=await host(a),id=new URL(url).hash.slice(6)
  const p=await device(browser)
  await p.goto(origin+'/#room=bad');await button(p,'Join room').click()
  await expect(p.getByText(/Invalid invitation/)).toBeVisible()
  expect((await count(p)).attaches).toBe(0)
  await p.getByLabel('Room invitation').fill('0'.repeat(32))
  await button(p,'Join room').click()
  await expect(p.getByText(/Invite invalid or expired/i)).toBeVisible()
  await button(p,'Return to solo').click()
  await button(p,'Start focus').click()
  await join(p,url)
  const sibling=await p.context().newPage()
  await join(sibling,url)
  expect((await count(sibling)).attaches).toBe(0)
  await p.close()
  await expect.poll(async()=>(await count(sibling)).attaches).toBe(1)
  const root='http://127.0.0.1:8080/v1/projects/demo-procus/databases/(default)/documents'
  const token=await sibling.evaluate(async()=>{const h=await import('/test-harness.js');return (await h.identify(null)).user.getIdToken()})
  const headers={Authorization:'Bearer '+token}
  const patch=await request.patch(root+'/rooms/'+id+'?updateMask.fieldPaths=name',{headers,data:{fields:{name:{stringValue:'Changed'}}}})
  expect(patch.status()).toBe(403)
  const name='projects/demo-procus/databases/(default)/documents/rooms/'+id
  const start={update:{name,fields:{state:{stringValue:'running'},revision:{integerValue:'1'},commandId:{stringValue:crypto.randomUUID().replaceAll('-','')}}},
    updateMask:{fieldPaths:['state','revision','commandId']},updateTransforms:[{fieldPath:'anchor',setToServerValue:'REQUEST_TIME'}]}
  expect((await request.post(root+':commit',{headers,data:{writes:[start]}})).status()).toBe(403)
  expect((await request.get(root+'/rooms',{headers})).status()).toBe(403)
  const owner=await a.evaluate(async()=>(await import('/test-harness.js')).db.uid)
  expect((await request.get(root+'/roomOwners/'+owner,{headers})).status()).toBe(403)
  expect((await request.get(root+'/users/'+owner+'/sync/head',{headers})).status()).toBe(403)
  const roomDoc=await (await request.get(root+'/rooms/'+id,{headers})).json()
  expect(Object.keys(roomDoc.fields).sort()).toEqual(['anchor','commandId','created','hostUid','lifetime','name','phase','remaining','revision','state'].sort())
  await button(a,'Start room timer').click()
  await expect(sibling.getByText('Focus · running')).toBeVisible()
  const hostContext=a.context();await a.close()
  await sibling.evaluate(()=>window.roomVirtualTime=25*60000)
  await expect(sibling.getByText('Waiting for host to advance the phase.')).toBeVisible()
  expect((await count(sibling)).writes).toBe(0)
  // Only the emulator admin fixture advances the persisted creation time to exercise request.time.
  const denyAfter=await request.patch(root+'/rooms/'+id+'?updateMask.fieldPaths=created',{headers:{Authorization:'Bearer owner'},data:{fields:{created:{timestampValue:new Date(Date.now()-86400000).toISOString()}}}})
  expect(denyAfter.status()).toBe(200)
  expect((await request.get(root+'/rooms/'+id,{headers})).status()).toBe(403)
  await expect(sibling.getByText(/expired/i).first()).toBeVisible()
  await button(sibling,'Return to solo').click()
  expect(await sibling.evaluate(async()=>(await (await import('/test-harness.js')).read()).active)).toBeTruthy()
  const returned=await hostContext.newPage();await returned.goto(origin)
  await button(returned,'Your workspace').click();await button(returned,'Rooms').click()
  await button(returned,'Clean up ended or expired room').click()
  await expect(returned.getByText('Closed invitation removed.')).toBeVisible()
  expect((await request.get(root+'/rooms/'+id,{headers:{Authorization:'Bearer owner'}})).status()).toBe(404)
  expect((await request.get(root+'/roomOwners/'+owner,{headers:{Authorization:'Bearer owner'}})).status()).toBe(404)
  await button(returned,'Return to solo').click()
  await expect.poll(()=>returned.evaluate(async()=>(await import('/test-harness.js')).sync.status)).toBe('Synced')
})
test('operator sweep resumes from a cursor and preserves a newer owner pointer',async({request})=>{
  const root='projects/demo-procus/databases/(default)/documents',headers={Authorization:'Bearer owner'}
  const base='http://127.0.0.1:8080/v1/'+root,uid=crypto.randomUUID()
  const ids=[1,2,3].map(()=>crypto.randomUUID().replaceAll('-','')).sort()
  const old={timestampValue:new Date(Date.now()-3600000).toISOString()}
  const records=ids.map((id,i)=>({update:{name:root+'/rooms/'+id,fields:{hostUid:{stringValue:uid},created:i===2?{timestampValue:new Date().toISOString()}:old,lifetime:{integerValue:'60000'}}}}))
  const ptr={update:{name:root+'/roomOwners/'+uid,fields:{roomId:{stringValue:ids[2]}}}}
  expect((await request.post(base+':commit',{headers,data:{writes:[...records,ptr]}})).status()).toBe(200)
  const sweep=(after?:string)=>execFileSync(process.execPath,['scripts/cleanup-expired-rooms.mjs',...(after?[after]:[])],{encoding:'utf8'})
  sweep(ids[0])
  expect((await request.get(base+'/rooms/'+ids[0],{headers})).status()).toBe(200)
  expect((await request.get(base+'/rooms/'+ids[1],{headers})).status()).toBe(404)
  sweep()
  expect((await request.get(base+'/rooms/'+ids[0],{headers})).status()).toBe(404)
  expect((await request.get(base+'/rooms/'+ids[2],{headers})).status()).toBe(200)
  expect((await (await request.get(base+'/roomOwners/'+uid,{headers})).json()).fields.roomId.stringValue).toBe(ids[2])
})

test('quota-limited and uncertain calibration can recover without changing the room',async({browser})=>{
  const a=await device(browser),url=await host(a),p=await device(browser)
  await p.context().route('**/*:batchGet',r=>r.fulfill({status:429,contentType:'application/json',body:'{}'}))
  await p.goto(url);await button(p,'Join room').click()
  await expect(p.getByText(/Room service is full/)).toBeVisible()
  await p.context().unroute('**/*:batchGet')
  await p.context().route('**/*:batchGet',async r=>{
    // Delay the local emulator response in transit to exceed the ±2 s confidence threshold.
    const response=await r.fetch();await new Promise(resolve=>setTimeout(resolve,4300));await r.fulfill({response})
  })
  await button(p,'Retry room connection').click()
  await expect(p.getByText(/Clock uncertainty exceeds/)).toBeVisible({timeout:12000})
  await p.context().unroute('**/*:batchGet')
  await button(p,'Retry room connection').click()
  await expect(p.getByText('Connected',{exact:true})).toBeVisible()
  expect((await count(p)).writes).toBe(0)
})
