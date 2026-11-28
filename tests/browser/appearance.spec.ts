import {expect,test,type Page} from '@playwright/test'
import {writeFile} from 'node:fs/promises'
const origin='http://127.0.0.1:4187'
const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true})
const select=(p:Page,name:string)=>p.getByRole('combobox',{name,exact:true})
const trace=new Map<string,string[]>()
test.beforeEach(async({context},info)=>{
  const unexpected:string[]=[];trace.set(info.testId,unexpected)
  context.on('request',req=>{
    const u=new URL(req.url())
    if(u.protocol==='blob:'&&u.origin===origin)return
    if(u.protocol==='edge:'&&['downloads-hub','resources','fileicon'].includes(u.hostname))return
    if(u.origin!==origin||req.method()!=='GET'||!/^\/(?:$|assets\/|licenses\/|index\.html$|sw\.js$|mark\.svg$|stillwater\.svg$|provenance\.json$)/.test(u.pathname))unexpected.push(req.url())
  })
  context.on('page',p=>p.on('websocket',s=>unexpected.push(s.url())))
})
test.afterEach(async({},info)=>{
  const requests=trace.get(info.testId)!
  expect(requests).toEqual([])
  console.log(info.title+' · non-shell network requests = '+requests.length)
  trace.delete(info.testId)
})
async function offline(p:Page){
  await p.goto('/')
  await p.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))})
  await p.context().setOffline(true)
}
async function category(p:Page,name:string){
  await expect(p.locator('.appearance')).toBeVisible()
  const picker=select(p,'Settings category')
  if(await picker.isVisible())await picker.selectOption(name)
  else await button(p,name).click()
  await expect(p.getByRole('region',{name,exact:true})).toBeVisible()
}
async function close(p:Page){await button(p,'Close dialog').click();await expect(p.getByRole('dialog')).toBeHidden()}

test('panel motion releases focus immediately and supports reduced motion',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.setViewportSize({width:1440,height:900})
  await offline(page)
  await button(page,'Start focus').click()
  await expect(button(page,'Pause')).toBeVisible()
  const tasks=button(page,'Tasks')
  const panel=page.locator('dialog.panel')
  await tasks.click()
  await expect(panel).toHaveCSS('transition-duration','0.18s')
  await expect(panel).toHaveCSS('--panel-enter-offset','8px 0')
  await page.evaluate(()=>{
    const dialog=document.querySelector('dialog[open]')!
    dialog.getBoundingClientRect()
    dialog.querySelector('button')!.click()
  })
  await expect(tasks).toBeFocused()
  await tasks.press('Enter')
  await expect(page.getByRole('dialog',{name:'Tasks'})).toBeVisible()
  await page.mouse.click(4,4)
  await expect(tasks).toBeFocused()
  await expect(panel).toHaveCount(0)
  await expect(button(page,'Pause')).toBeVisible()

  await button(page,'Timer settings').click()
  await page.getByRole('spinbutton',{name:'Focus minutes'}).fill('12')
  await page.evaluate(async()=>{
    const settings=Array.from(document.querySelectorAll('button')).find(button=>button.textContent==='Timer settings')!
    document.querySelector<HTMLButtonElement>('dialog[open] header button')!.click()
    await new Promise(requestAnimationFrame)
    settings.click()
  })
  await expect(page.getByRole('spinbutton',{name:'Focus minutes'})).toHaveValue('25')
  await close(page)

  await page.setViewportSize({width:390,height:420})
  await tasks.click()
  await expect(panel).toHaveCSS('--panel-enter-offset','0 12px')
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect(panel).toHaveCSS('transition-duration','0s')
  await expect(page.locator('.scene-layer')).toHaveCSS('animation-name','none')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(tasks).toBeFocused()
})

test('view fades keep the running timer steady across scenes',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'})
  await offline(page)
  await button(page,'Your workspace').click()
  await button(page,'Appearance').click()
  await category(page,'Scenes')
  for(const [view,scene] of [['Home','Window Seat'],['Focus','After Hours'],['Ambient','Polar Drift']]){
    await select(page,'Scene destination').selectOption(view)
    await button(page,'Preview '+scene).click()
    await button(page,'Apply to '+view).click()
    await expect(button(page,'Preview '+scene)).toContainText('Applied')
  }
  await close(page)
  await button(page,'Start focus').click()
  await expect(button(page,'Pause')).toBeVisible()
  await expect(page.locator('.scene-layer img')).toHaveAttribute('src',/city\.svg$/)
  await expect(page.locator('.scene-layer')).toHaveCSS('animation-duration','0.22s')
  await page.getByRole('button',{name:/^Current scene:/}).click()
  await page.getByRole('link',{name:'Enter ambient view'}).click()
  await expect(page.locator('.scene-layer img')).toHaveAttribute('src',/aurora\.svg$/)
  await page.getByRole('link',{name:'Home',exact:true}).click()
  await expect(page.locator('.scene-layer img')).toHaveAttribute('src',/loft\.svg$/)
  await page.getByRole('link',{name:'Focus',exact:true}).click()
  await expect(button(page,'Pause')).toBeVisible()
  await expect(page.locator('.workspace-timer')).toHaveCSS('opacity','1')
})

test('viewport captures of the offline workspace and keyboard renderer settings',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await offline(page)
  await page.goto(origin+'/#focus')
  await button(page,'Start focus').click();await expect(button(page,'Pause')).toBeVisible()
  await page.setViewportSize({width:1440,height:900})
  await button(page,'Your workspace').focus();await page.keyboard.press('Enter');await button(page,'Appearance').click()
  for(const sample of [0,50,100]){
    const slider=page.getByRole('slider',{name:/Preview progress/})
    await slider.focus();await page.keyboard.press(sample===0?'Home':sample===100?'End':'Home')
    if(sample===50)for(let i=0;i<5;i++)await page.keyboard.press('PageUp')
    await expect(slider).toHaveValue(String(sample))
    const models=page.locator('.render-grid [data-fraction]')
    expect(await models.count()).toBe(6)
    for(const m of await models.all())await expect(m).toHaveAttribute('data-fraction',String(sample/100))
    await page.screenshot({path:info.outputPath('Renderers-'+sample+'.png')})
  }
  await button(page,'Gauge renderer').focus();await page.keyboard.press('Enter')
  await expect(button(page,'Gauge renderer')).toHaveAttribute('aria-pressed','true')
  const hide=page.getByRole('checkbox',{name:'Show digits on graphical timers'})
  await hide.focus();await page.keyboard.press('Space');await expect(hide).not.toBeChecked()
  await page.keyboard.press('Escape')
  await expect(button(page,'Your workspace')).toBeFocused()
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label',/Focus timer, \d+:\d+/)
  await expect(page.locator('.workspace-timer .timer-value')).toHaveCount(0)
  await expect(page.getByRole('progressbar',{name:'Phase progress'})).toBeVisible()
  await button(page,'Your workspace').click();await button(page,'Appearance').click()
  await page.getByRole('checkbox',{name:'Show digits on graphical timers'}).click()
  await page.getByRole('checkbox',{name:'Show separate progress line'}).click()
  await button(page,'Flip renderer').click();await expect(button(page,'Flip renderer')).toHaveAttribute('aria-pressed','true')
  await category(page,'Scenes')
  await button(page,'Preview Polar Drift').click();await button(page,'Apply to Focus').click()
  await expect(button(page,'Preview Polar Drift')).toContainText('Applied')
  await page.screenshot({path:info.outputPath('Scene-picker.png')})
  await close(page)
  await expect(page.getByRole('progressbar',{name:'Phase progress'})).toHaveCount(0)
  await expect(page.locator('.aurora-motion')).toHaveCount(0)
  await expect(page.locator('.workspace-timer .flip-tile>span').first()).toHaveCSS('animation-name','none')
  for(const [width,height] of [[360,740],[390,844],[768,1024],[1024,768],[1440,900],[640,360]]){
    await page.setViewportSize({width,height})
    for(const view of ['Home','Focus','Ambient']){
      if(view==='Ambient'){
        await page.getByRole('button',{name:/^Current scene:/}).click()
        await page.getByRole('link',{name:'Enter ambient view'}).click()
      }else await page.getByRole('link',{name:view,exact:true}).click()
      await expect(page.getByRole('region',{name:view+' workspace'})).toBeVisible()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
      if(view==='Focus')await expect(button(page,'Pause')).toBeInViewport()
      await page.screenshot({path:info.outputPath(view+'-'+width+'x'+height+'.png')})
    }
  }
  await page.setViewportSize({width:720,height:450})
  await button(page,'Your workspace').click();await button(page,'Appearance').click();await category(page,'Clock & quotes')
  await page.locator('html').evaluate(el=>el.style.zoom='2')
  await page.getByRole('textbox',{name:'Display name'}).focus()
  await page.screenshot({path:info.outputPath('Zoom-200.png')})
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0)
  await expect(button(page,'Close dialog')).toBeInViewport()
})
test('clock preferences, independent assignments, launch shuffle and clear-mode restoration',async({page})=>{
  await offline(page)
  await button(page,'Your workspace').click();await button(page,'Appearance').click();await category(page,'Clock & quotes')
  await select(page,'Preview typeface').selectOption('Handwriting');await button(page,'Apply typeface').click()
  await select(page,'Display size').selectOption('Huge');await select(page,'Clock format').selectOption('12-hour')
  await page.getByText('Show clock seconds',{exact:true}).click();await page.getByText('Flip clock',{exact:true}).click()
  await select(page,'Flip palette').selectOption('Ember')
  await page.getByLabel('Display name',{exact:true}).fill('River');await page.getByLabel('Display name',{exact:true}).press('Enter')
  await select(page,'Greeting').selectOption('Generic');await select(page,'Quote category').selectOption('Gratitude')
  await page.getByRole('checkbox',{name:'Show Home quote'}).click();await page.getByRole('checkbox',{name:'Show Focus quote'}).click()
  await category(page,'Scenes');await select(page,'Scene destination').selectOption('Ambient')
  await select(page,'Browse category').selectOption('Urban');await button(page,'Preview After Hours').click()
  await button(page,'Save favorite').click();await button(page,'Apply to Ambient').click()
  await expect(button(page,'Preview After Hours')).toContainText('Applied')
  await select(page,'Browse category').selectOption('Favorites');await expect(page.locator('.scene-gallery button')).toHaveCount(1)
  await category(page,'Extras')
  await select(page,'Open settings at').selectOption('Scenes')
  await page.getByRole('checkbox',{name:'Show dashboard streak'}).click()
  await button(page,'Enter clear mode').click();await expect(page.locator('main')).toHaveClass(/clear-mode/)
  await page.keyboard.press('Tab');await expect(button(page,'Your workspace')).toBeVisible()
  await expect(page.getByRole('heading',{name:'Welcome, River'})).toBeVisible()
  await expect(page.locator('.home-clock')).toHaveCSS('font-family',/Caveat/)
  await expect(page.locator('.home-clock')).toHaveText(/\d+:\d+:\d+\s[AP]M/)
  await expect(page.locator('.quote')).toHaveCount(0)
  await page.getByRole('link',{name:'Focus',exact:true}).click();await expect(page.locator('.quote')).toBeVisible()
  await page.getByRole('button',{name:/^Current scene:/}).click();await page.getByRole('link',{name:'Enter ambient view'}).click();await expect(page.locator('.scene strong')).toHaveText('After Hours')
  await button(page,'Your workspace').click();await button(page,'Appearance').click();await expect(page.getByRole('region',{name:'Scenes',exact:true})).toBeVisible()
  await select(page,'Shuffle built-in category').selectOption('Nature');await button(page,'Shuffle Ambient now').click()
  await expect(button(page,'Preview Fern Valley')).toContainText('Applied')
  await button(page,'Preview Window Seat').click();await button(page,'Apply to all').click()
  await expect(button(page,'Preview Window Seat')).toContainText('Applied')
  await page.getByRole('checkbox',{name:'Shuffle opening view on launch'}).click()
  await expect(page.getByRole('checkbox',{name:'Shuffle opening view on launch'})).toBeChecked()
  await page.reload();await expect(page.locator('.scene strong')).toHaveText('Fern Valley')
  await page.getByRole('link',{name:'Home',exact:true}).click();await expect(page.locator('.scene strong')).toHaveText('Window Seat')
})

test('local media validation, poster fallback and five persistent video favorites',async({page})=>{
  await offline(page)
  await button(page,'Your workspace').click();await button(page,'Appearance').click();await category(page,'Scenes')
  const input=page.getByLabel('Upload local scenes',{exact:true})
  for(const [name,mime,bytes,expected] of [
    ['sample.heic','image/heic',20,'HEIC conversion'],
    ['large.png','image/png',5000001,'5 MB or less'],
    ['bad.png','image/png',10,'do not match']
  ] as const){
    await input.setInputFiles({name,mimeType:mime,buffer:Buffer.alloc(bytes)})
    await expect(page.getByRole('alert')).toContainText(expected)
  }
  async function image(width:number){
    return await page.evaluate(w=>{const c=document.createElement('canvas');c.width=w;c.height=450
      const ctx=c.getContext('2d')!;ctx.fillStyle='#2b5362';ctx.fillRect(0,0,w,450)
      return c.toDataURL('image/png').split(',')[1]},width)
  }
  await input.setInputFiles({name:'small.png',mimeType:'image/png',buffer:Buffer.from(await image(799),'base64')})
  await expect(page.getByRole('alert')).toContainText('800 pixels')
  await input.setInputFiles({name:'Local coast.png',mimeType:'image/png',buffer:Buffer.from(await image(800),'base64')})
  await expect(button(page,'Preview Local coast.png')).toBeVisible()
  await button(page,'Apply to Home').click();await expect(button(page,'Preview Local coast.png')).toContainText('Applied')
  await input.evaluate(async el=>{
    const c=document.createElement('canvas');c.width=800;c.height=450
    const ctx=c.getContext('2d')!,stream=c.captureStream(12)
    const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'}),chunks:Blob[]=[]
    recorder.ondataavailable=e=>chunks.push(e.data)
    const stopped=new Promise<void>(r=>recorder.onstop=()=>r())
    document.body.append(c);c.style.cssText='position:fixed;top:0;left:0;width:8px;height:5px'
    recorder.start()
    for(let i=0;i<12;i++){ctx.fillStyle='rgb(20,45,'+(60+i*10)+')';ctx.fillRect(0,0,800,450);await new Promise(r=>setTimeout(r,90))}
    recorder.stop();await stopped;stream.getTracks().forEach(t=>t.stop())
    c.remove()
    const probe=document.createElement('video')
    const url=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}))
    try{await new Promise<void>((resolve,reject)=>{
      probe.onloadeddata=()=>resolve();probe.onerror=()=>reject(Error('Recorded fixture: '+probe.error?.message+'; '+chunks.map(b=>b.size).join(',')+' bytes'));probe.src=url
    })}finally{URL.revokeObjectURL(url)}
    const data=new DataTransfer()
    for(let i=1;i<=5;i++)data.items.add(new File(chunks,'Study '+i+'.webm',{type:'video/webm'}))
    const input=el as HTMLInputElement;input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))
  })
  await expect(button(page,'Preview Study 5.webm')).toBeVisible()
  await select(page,'Browse category').selectOption('Favorites');await expect(page.locator('.scene-gallery button')).toHaveCount(6)
  await button(page,'Preview Study 5.webm').click()
  const download=page.waitForEvent('download');await button(page,'Export original').click()
  expect((await download).suggestedFilename()).toBe('Study 5.webm')
  await button(page,'Apply to all').click();await expect(button(page,'Preview Study 5.webm')).toContainText('Applied')
  const opacity=page.getByLabel('Scene opacity',{exact:true});await opacity.focus();await page.keyboard.press('ArrowLeft')
  await expect(opacity).toHaveValue('99')
  await close(page)
  await expect(page.locator('.scene-layer video')).toBeVisible()
  await page.reload();await expect(page.locator('.scene strong')).toHaveText('Study 5.webm')
  await expect(page.locator('.scene-layer')).toHaveCSS('opacity','0.99')
  await button(page,'Your workspace').click();await button(page,'Appearance').click();await category(page,'Extras')
  await page.getByLabel('Animate scenes').click()
  await expect(page.locator('.scene-layer video')).toHaveCount(0)
  await page.getByLabel('Animate scenes').click()
  await expect(page.locator('.scene-layer video')).toBeVisible()
  await close(page)
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect(page.locator('.scene-layer video')).toHaveCount(0)
  await expect(page.locator('.scene-layer img')).toBeVisible()
  // A damaged local original still has its saved poster and an actionable error.
  await page.emulateMedia({reducedMotion:'no-preference'})
  await expect(page.locator('.scene-layer video')).toBeVisible()
  await page.locator('.scene-layer video').evaluate(el=>{(el as HTMLVideoElement).src=URL.createObjectURL(new Blob(['invalid video'],{type:'video/webm'}))})
  await expect(page.getByText(/Scene unavailable/)).toBeVisible()
  await button(page,'Start focus').click();await expect(button(page,'Pause')).toBeVisible()
})

test('native capability results and permission-denied feedback',async({page,context},info)=>{
  const cdp=await context.newCDPSession(page)
  await cdp.send('Browser.setPermission',{origin,permission:{name:'notifications'},setting:'denied'})
  await offline(page)
  await page.getByRole('link',{name:'Focus',exact:true}).click()
  await button(page,'Timer settings').click();await select(page,'Timer mode').selectOption('Countdown')
  await page.getByLabel('Focus minutes').fill('1');await page.getByLabel('Session priority').fill('Reading')
  await button(page,'Apply settings').click();await expect(page.getByRole('timer')).toHaveText('01:00')
  await page.clock.setFixedTime(new Date('2026-11-19T04:00:00Z'))
  await button(page,'Start focus').click();await expect(button(page,'Pause')).toBeVisible()
  await button(page,'Your workspace').click();await button(page,'Appearance').click();await category(page,'Extras')
  await button(page,'Enable desktop alerts').click()
  await expect(page.getByText(/Notification permission · denied/)).toBeVisible()
  await page.screenshot({path:info.outputPath('Permission-denied.png')})
  const results:Record<string,string>={notification:'denied'}
  if(await button(page,'Enter full screen').isEnabled()){
    await button(page,'Enter full screen').click()
    if(await page.evaluate(()=>!!document.fullscreenElement)){
      results.fullscreen='entered';await button(page,'Exit full screen').click()
    }else results.fullscreen='browser declined'
  }else results.fullscreen='unsupported'
  await page.getByLabel('Keep screen awake').click()
  await expect(page.getByText(/Screen wake lock · (Active|Unsupported|Unavailable or denied|Released)/)).toBeVisible()
  results.wake=(await page.getByText(/Screen wake lock ·/).textContent())!
  if(results.wake.endsWith('Active')){
    // Exercise the visibility handler with the real browser lock, without suspending the runner.
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))})
    await expect(page.getByText('Screen wake lock · Released')).toBeVisible()
    await page.evaluate(()=>{Reflect.deleteProperty(document,'hidden');document.dispatchEvent(new Event('visibilitychange'))})
    await expect(page.getByText('Screen wake lock · Active')).toBeVisible()
    results.wake+='; released and reacquired on injected visibility changes'
  }
  if(await button(page,'Open picture-in-picture').count()){
    await button(page,'Open picture-in-picture').click()
    await expect(page.getByRole('button',{name:/Close picture-in-picture|Close dialog/}).first()).toBeVisible()
    const mirror=()=>page.evaluate(()=>((window as any).documentPictureInPicture.window?.document.body.textContent??'') as string)
    if(await button(page,'Close picture-in-picture').count()){
      await expect.poll(mirror).toContain('Reading');await expect.poll(mirror).toContain('01:00')
      await page.getByLabel('Show current priority in mini timer').click();await expect.poll(mirror).not.toContain('Reading')
      await page.clock.setFixedTime(new Date('2026-11-19T04:00:30Z'));await expect.poll(mirror).toContain('00:30')
      await button(page,'Close picture-in-picture').click();results.pip='native mirror, time and priority verified'
    }else{await expect(page.getByRole('heading',{name:'Narrow timer'})).toBeVisible();await button(page,'Close dialog').click();results.pip='request declined; narrow timer'}
  }else{await button(page,'Open narrow timer').click();await expect(page.getByRole('heading',{name:'Narrow timer'})).toBeVisible();await button(page,'Close dialog').click();results.pip='unsupported; narrow timer'}
  await close(page)
  await page.clock.setFixedTime(new Date('2026-11-19T04:01:01Z'))
  await expect(page.getByRole('dialog').getByRole('status')).toHaveText('Focus complete · 1 focus timer today · 1 min focused')
  await writeFile(info.outputPath('capabilities.json'),JSON.stringify(results,null,2))
  console.log('Native browser results',results)
})
test('unavailable native APIs leave a working narrow timer and clear mode restores on pointer',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,'documentPictureInPicture',{value:undefined}))
  await offline(page);await button(page,'Your workspace').click();await button(page,'Appearance').click();await category(page,'Extras')
  await button(page,'Open narrow timer').click();await expect(page.getByRole('dialog').getByRole('timer')).toHaveText('25:00')
  await button(page,'Close dialog').click()
  await button(page,'Enter clear mode').click();await expect(page.locator('main')).toHaveClass(/clear-mode/)
  await page.mouse.move(4,4);await expect(button(page,'Your workspace')).toBeVisible()
})

test('keyboard-only navigation selects a scene, starts a timer and restores the invoking control',async({page},info)=>{
  await offline(page);await page.setViewportSize({width:1440,height:900})
  async function tabTo(locator:ReturnType<typeof button>){
    for(let i=0;i<80;i++){
      if(await locator.evaluateAll(els=>els.includes(document.activeElement as HTMLElement)))return
      await page.keyboard.press('Tab')
    }
    throw Error('Control unreachable in the tab sequence')
  }
  await tabTo(button(page,'Your workspace'));await page.keyboard.press('Enter')
  await tabTo(button(page,'Appearance'));await page.keyboard.press('Enter')
  await tabTo(button(page,'Scenes'));await page.keyboard.press('Enter')
  await tabTo(button(page,'Preview After Hours'));await page.keyboard.press('Enter')
  await tabTo(button(page,'Apply to Home'));await page.keyboard.press('Enter')
  await expect(button(page,'Preview After Hours')).toContainText('Applied')
  await page.screenshot({path:info.outputPath('Keyboard-scene.png')})
  await page.keyboard.press('Escape');await expect(button(page,'Your workspace')).toBeFocused()
  await tabTo(page.getByRole('link',{name:'Focus',exact:true}));await page.keyboard.press('Enter')
  await tabTo(button(page,'Start focus'));await page.keyboard.press('Enter')
  await expect(button(page,'Pause')).toBeFocused();await page.keyboard.press('Enter');await expect(button(page,'Resume')).toBeVisible()
  await tabTo(button(page,'End session'));await page.keyboard.press('Enter');await expect(page.getByRole('heading',{name:'Session recap'})).toBeVisible()
})
test('live sequence tallies, volume preview and deduplicated audio across two tabs',async({page,context})=>{
  await context.addInitScript(()=>{
    const trace:{frequency:number}[]=[]
    ;(window as any).tonesPlayed=trace
    const start=OscillatorNode.prototype.start
    OscillatorNode.prototype.start=function(when?:number){trace.push({frequency:this.frequency.value});return start.call(this,when)}
  })
  await offline(page);await page.setViewportSize({width:1200,height:800})
  const at=new Date('2026-11-19T09:00:00Z');await page.clock.setFixedTime(at)
  await button(page,'Your workspace').click();await button(page,'Appearance').click()
  await select(page,'Focus tallies').selectOption('Moon cycle')
  await select(page,'Completion sound').selectOption('Ember')
  await page.getByLabel('Alert volume').focus();await page.keyboard.press('Home');await page.keyboard.press('ArrowRight')
  await expect(page.getByLabel('Alert volume')).toHaveValue('1')
  await button(page,'Preview sound').click();await expect.poll(()=>page.evaluate(()=>(window as any).tonesPlayed.map((n:any)=>n.frequency))).toEqual([392,294])
  await close(page);await page.getByRole('link',{name:'Focus',exact:true}).click()
  await button(page,'Timer settings').click();await page.getByLabel('Focus minutes').fill('1')
  await page.getByLabel('Short break minutes').fill('1');await page.getByLabel('Start next phase automatically').click()
  await button(page,'Apply settings').click();await expect(page.getByRole('timer')).toHaveText('01:00')
  await button(page,'Start focus').click();await expect(button(page,'Pause')).toBeVisible()
  const peer=await context.newPage();await peer.clock.setFixedTime(at);await peer.goto(origin+'/#focus')
  await expect(button(peer,'Pause')).toBeVisible()
  const later=new Date(+at+7*60000)
  await Promise.all([page.clock.setFixedTime(later),peer.clock.setFixedTime(later)])
  await expect(page.locator('.tallies')).toContainText('◔ ◑ ◕ ●')
  await expect(page.getByRole('status')).toHaveText('Focus complete · 4 focus timers today · 4 min focused')
  await expect.poll(()=>page.evaluate(()=>(window as any).tonesPlayed.length)).toBe(4)
  expect(await peer.evaluate(()=>(window as any).tonesPlayed.length)).toBe(0)
})
test.describe('compact touch layout',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844}})
  test('touch restores clear mode and a shortened viewport keeps the editor reachable',async({page},info)=>{
    await offline(page)
    await button(page,'Stats').tap();await expect(page.getByText('Your first session will appear here.')).toBeVisible()
    await page.screenshot({path:info.outputPath('Stats-empty.png')});await close(page)
    await button(page,'Your workspace').tap();await button(page,'Appearance').click();await category(page,'Extras')
    await button(page,'Enter clear mode').tap();await expect(page.locator('main')).toHaveClass(/clear-mode/)
    await page.touchscreen.tap(10,10);await expect(button(page,'Your workspace')).toBeVisible()
    await button(page,'Your workspace').tap();await button(page,'Appearance').click();await category(page,'Clock & quotes')
    await page.setViewportSize({width:390,height:460})
    await page.getByLabel('Display name',{exact:true}).tap();await page.keyboard.insertText('Ember')
    await expect(page.getByLabel('Display name',{exact:true})).toBeInViewport()
    await page.screenshot({path:info.outputPath('Soft-keyboard-layout.png')})
  })
})
