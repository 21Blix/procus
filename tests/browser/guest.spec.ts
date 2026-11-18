import {test,expect} from '@playwright/test'
test.beforeEach(async({context},info)=>{
  const unexpected:string[]=[]
  context.on('request',r=>{
    const url=new URL(r.url())
    if(url.origin!=='http://127.0.0.1:4187'||r.method()!=='GET'||
      !/^\/(?:$|assets\/|licenses\/|index\.html$|sw\.js$|mark\.svg$|stillwater\.svg$|provenance\.json$)/.test(url.pathname))unexpected.push(r.url())
  })
  context.on('page',p=>p.on('websocket',socket=>unexpected.push(socket.url())))
  info.annotations.push({type:'network trace',description:'Static guest shell only'})
  traces.set(info.testId,unexpected)
})
const traces=new Map<string,string[]>()
test.afterEach(async({},info)=>{
  const requests=traces.get(info.testId)
  expect(requests).toEqual([])
  console.log(info.title,'— observed non-shell requests:',requests?.length)
  traces.delete(info.testId)
})
test('offline guest completes two focus timers and a break, reloads and reopens the same recap',async({page,context})=>{
  const origin='http://127.0.0.1:4187'
  const external:string[]=[]
  page.on('pageerror',error=>console.error(error.message))
  page.on('requestfailed',r=>console.error(r.url(),r.failure()))
  context.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url())})
  await page.clock.install({time:new Date('2026-11-18T10:00:00Z')})
  await page.goto('/')
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))})
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading',{name:/Good /})).toBeVisible()
  await page.getByRole('link',{name:'Focus',exact:true}).click()
  await page.getByRole('button',{name:'Timer settings'}).click()
  await page.getByLabel('Focus minutes').fill('1')
  await page.getByLabel('Short break minutes').fill('1')
  await page.getByLabel('Session priority').fill('Draft introduction')
  await page.getByRole('button',{name:'Apply settings'}).click()
  await page.getByRole('button',{name:'Start focus'}).click()
  await page.getByRole('button',{name:'Pause'}).click()
  await expect(page.getByRole('button',{name:'Resume'})).toBeVisible()
  const paused=await page.getByRole('timer').textContent()
  await page.clock.fastForward(40000)
  await page.getByRole('link',{name:'Ambient'}).click()
  await expect(page.getByRole('timer')).toHaveText(paused!)
  await page.getByRole('button',{name:'Resume'}).click()
  await expect(page.getByRole('button',{name:'Pause'})).toBeVisible()
  await page.clock.fastForward(20000)
  await page.reload()
  await expect(page.getByRole('timer')).toHaveText(/00:(39|40)/)
  await page.getByRole('link',{name:'Focus',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Draft introduction'})).toBeVisible()
  for(const [index,phase] of ['Short break','Focus','Short break'].entries()){
    await page.clock.fastForward(61000)
    await expect(page.getByRole('combobox',{name:'Phase',exact:true})).toHaveValue(phase)
    if(index<2){
      await page.getByRole('button',{name:'Start phase'}).click()
      await expect(page.getByRole('button',{name:'Pause'})).toBeVisible()
    }
  }
  await page.getByRole('button',{name:'End session'}).click()
  const dialog=page.getByRole('dialog')
  await expect(dialog.getByText('02:00')).toBeVisible()
  await expect(dialog.getByText('01:00')).toBeVisible()
  await expect(dialog.locator('dd')).toHaveText(['02:00','01:00','2','0','1'])
  await dialog.getByRole('button',{name:'Done'}).click()
  await page.reload()
  await page.getByRole('button',{name:'History'}).click()
  await page.getByRole('button',{name:/Draft introduction/}).click()
  await expect(dialog.locator('dd')).toHaveText(['02:00','01:00','2','0','1'])
  await dialog.getByRole('button',{name:'Continue'}).click()
  await expect(page.getByRole('button',{name:'Pause'})).toBeVisible()
  expect(external).toEqual([])
  console.log('Offline guest trace: observed external requests =',external.length)
})
for(const fallback of [false,true])test('two tabs serialize racing commands, IndexedDB fallback '+fallback,async({context,page})=>{
  if(fallback)await context.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}))
  const peer=await context.newPage()
  await Promise.all([page.goto('/#focus'),peer.goto('/#focus')])
  await Promise.all([page,peer].map(p=>expect(p.getByRole('button',{name:'Start focus'})).toBeEnabled()))
  await page.getByRole('button',{name:'Start focus'}).click()
  await expect(peer.getByRole('button',{name:'Pause'})).toBeVisible()
  await Promise.all([page,peer].map(p=>p.getByRole('button',{name:'End session'}).evaluate(b=>(b as HTMLButtonElement).click())))
  for(const p of [page,peer])await expect(p.getByRole('heading',{name:'Session recap'})).toBeVisible()
  await peer.getByRole('button',{name:'Done'}).click()
  await page.getByRole('button',{name:'History'}).click()
  await expect(page.locator('.history-row')).toHaveCount(1)
})
test('workspace controls fit the six design viewports',async({page},info)=>{
  await page.goto('/')
  for(const [width,height] of [[360,740],[390,844],[768,1024],[1024,768],[1440,900],[640,360]]){
    await page.setViewportSize({width,height})
    for(const view of ['Home','Focus','Ambient']){
      await page.getByRole('link',{name:view,exact:true}).click()
      await expect(page.getByRole('region',{name:view+' workspace'})).toBeVisible()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
      if(width===1440||width===360)await page.screenshot({path:info.outputPath(view+'-'+width+'.png')})
    }
  }
})

