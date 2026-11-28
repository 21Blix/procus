import {test,expect,type Page} from '@playwright/test'
const origin='http://127.0.0.1:4187'
const traces=new Map<string,string[]>()
test.beforeEach(async({context},info)=>{
  const outside:string[]=[]
  context.on('request',r=>{if(new URL(r.url()).origin!==origin)outside.push(r.url())})
  context.on('page',p=>p.on('websocket',s=>outside.push(s.url())))
  traces.set(info.testId,outside)
})
test.afterEach(async({},info)=>{
  const requests=traces.get(info.testId)!
  console.log(info.title, 'observed external requests / sockets:',requests)
  expect(requests.filter(url=>/firebase|firestore|identitytoolkit|securetoken|googleapis/i.test(url))).toEqual([])
  if(!info.title.includes('blocked'))expect(requests).toEqual([])
  traces.delete(info.testId)
})
const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true})
async function offline(page:Page){
  await page.goto('/')
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await page.context().setOffline(true)
  await page.reload()
}
test('offline simultaneous audio, independent levels, transport and original music',async({page})=>{
  await page.addInitScript(()=>{
    const src:AudioBufferSourceNode[]=[]
    const gains:GainNode[]=[],oscillators:OscillatorNode[]=[]
    Object.assign(window,{sources:src,gains,oscillators})
    const create=AudioContext.prototype.createBufferSource
    AudioContext.prototype.createBufferSource=function(){const source=create.call(this);src.push(source);return source}
    const gain=AudioContext.prototype.createGain,osc=AudioContext.prototype.createOscillator
    AudioContext.prototype.createGain=function(){const node=gain.call(this);gains.push(node);return node}
    AudioContext.prototype.createOscillator=function(){const node=osc.call(this);oscillators.push(node);return node}
    document.addEventListener('playing',event=>{if(event.target instanceof HTMLAudioElement)Object.assign(window,{track:event.target})},true)
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){Object.assign(window,{track:this});return play.call(this)}
  })
  await offline(page)
  await button(page,'Audio').click()
  for(const label of ['Rain','Busy café','Ocean'])await button(page,label).click()
  await expect.poll(()=>page.evaluate(()=>((window as any).sources as AudioBufferSourceNode[]).filter(s=>s.loop&&s.buffer?.duration===8&&s.context.state==='running').length)).toBe(3)
  const rain=page.getByRole('slider',{name:/Rain gain/})
  await rain.focus();await rain.press('ArrowRight')
  await expect(rain).toHaveValue('41')
  await expect(page.getByRole('slider',{name:/Ocean gain/})).toHaveValue('40')
  await expect.poll(()=>page.evaluate(()=>(window as any).gains.map((n:GainNode)=>Math.round(n.gain.value*100)))).toEqual([41,40,40])
  await page.screenshot({path:test.info().outputPath('mixer.png')})
  await button(page,'Pause mix').click()
  await expect.poll(()=>page.evaluate(()=>(window as any).sources[0].context.state)).toBe('suspended')
  await button(page,'Close dialog').click();await page.getByRole('button',{name:/^Current scene:/}).click();await page.getByRole('link',{name:'Enter ambient view'}).click()
  await button(page,'Audio').click();await button(page,'Resume mix').click()
  await expect.poll(()=>page.evaluate(()=>(window as any).sources[0].context.state)).toBe('running')
  await expect(rain).toHaveValue('41')
  await page.getByLabel('Sound category').selectOption('Focus')
  for(const label of ['White noise','Pink noise','Brown noise','Delta · 2 Hz','Theta · 6 Hz','Alpha · 10 Hz','Beta · 18 Hz','Gamma · 40 Hz'])await button(page,label).click()
  await expect.poll(()=>page.evaluate(()=>(window as any).oscillators.map((n:OscillatorNode)=>n.frequency.value))).toEqual([180,182,180,186,180,190,180,198,180,220])
  await button(page,'Library').click()
  const tideline=page.getByRole('radio',{name:'Tideline Study'})
  await tideline.click();await expect(tideline).toBeChecked();await button(page,'Play track').click()
  await expect(button(page,'Pause track')).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>(window as any).track?.currentTime??0)).toBeGreaterThan(0)
  await button(page,'Close dialog').click();await button(page,'Audio').click()
  await button(page,'Library').click();await button(page,'Pause track').click()
  await page.reload();await button(page,'Audio').click()
  await expect(rain).toHaveValue('41');await expect(button(page,'Resume mix')).toBeVisible()
  await button(page,'Clear mix').click();await button(page,'Confirm clear').click()
  await expect(page.getByRole('slider')).toHaveCount(0)
})
test('new environmental loops play offline across category filters and restore after reload',async({page})=>{
  await page.addInitScript(()=>{
    const sources:AudioBufferSourceNode[]=[]
    Object.assign(window,{sources})
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){start.apply(this,args);sources.push(this)}
  })
  await offline(page)
  await button(page,'Audio').click()
  const categories:Record<string,string[]>={Lifestyle:['Airplane cabin','Commuter train'],Interior:['Laptop keyboard','Ticking clock','Fireplace'],Weather:['Rain on canvas','Wind through reeds'],Nature:['Waterfall','Summer night','Woodland birds'],Niche:['Cat purr','Space rumble']}
  for(const [category,labels] of Object.entries(categories)){
    await page.getByLabel('Sound category').selectOption(category)
    for(const label of labels)await button(page,label).click()
  }
  await expect.poll(()=>page.evaluate(()=>((window as any).sources as AudioBufferSourceNode[]).filter(s=>s.loop&&s.buffer?.duration===12&&s.context.state==='running').length)).toBe(12)
  await page.reload()
  await button(page,'Audio').click()
  await expect(page.getByRole('slider')).toHaveCount(12)
  await expect(button(page,'Resume mix')).toBeEnabled()
})
test('offline setup preview and selective import preserve recipient settings',async({page})=>{
  await offline(page)
  await button(page,'Audio').click();await button(page,'Rain').click();await button(page,'Close dialog').click()
  await button(page,'Your workspace').click();await button(page,'Share setup').click()
  await page.getByLabel('Setup name').selectOption('Amber Harbor')
  await page.getByLabel('theme',{exact:true}).uncheck();await page.getByLabel('sounds',{exact:true}).check()
  await button(page,'Create setup link').click()
  const link=await page.getByLabel('Portable link').inputValue()
  await button(page,'Close dialog').click();await button(page,'Audio').click()
  await button(page,'Rain').click();await button(page,'Ocean').click();await button(page,'Library').click()
  const tideline=page.getByRole('radio',{name:'Tideline Study'})
  await tideline.click();await expect(tideline).toBeChecked()
  await button(page,'Close dialog').click()
  await page.goto(link);await expect(page.getByRole('heading',{name:'Amber Harbor'})).toBeVisible()
  await expect(page.getByText('Off → 40')).toBeVisible();await expect(page.getByText('40 → Off')).toBeVisible()
  await button(page,'Close dialog').click();await button(page,'Audio').click()
  await expect(button(page,'Ocean')).toHaveAttribute('aria-pressed','true')
  await button(page,'Close dialog').click();await page.goto(link);await button(page,'Apply setup').click()
  await button(page,'Audio').click()
  await expect(button(page,'Rain')).toHaveAttribute('aria-pressed','true')
  await expect(button(page,'Ocean')).toHaveAttribute('aria-pressed','false')
  await button(page,'Library').click();await expect(page.getByRole('radio',{name:'Tideline Study'})).toBeChecked()
})
test('offline favorites, private links and external-open gap',async({page})=>{
  await offline(page);await button(page,'Audio').click();await button(page,'My Music').click()
  const url=page.getByLabel('Public music or video URL')
  await url.fill('https://soundcloud.com/forss/private/s-token');await button(page,'Review link').click()
  await expect(page.getByRole('alert')).toContainText('Unsupported or private')
  const list=['https://youtu.be/M7lc1UVf-VE','https://soundcloud.com/forss/flickermood','https://music.apple.com/us/album/music/123','https://open.spotify.com/track/0Lr4kGOYn9l83EjuK6cZFQ','https://music.amazon.in/albums/B012345678']
  for(const address of list){
    await url.fill(address);await button(page,'Review link').click();await button(page,'Save favorite').click()
    await expect(page.getByText(/Offline. Reconnect/)).toBeVisible()
    await expect(page.locator('iframe')).toHaveCount(0)
  }
  await page.reload();await button(page,'Audio').click();await button(page,'My Music').click()
  await expect(page.getByRole('button',{name:/^Remove https/})).toHaveCount(5)
  await page.context().setOffline(false)
  await button(page,list[4]).click()
  await expect(page.getByText(/External-open only/)).toBeVisible()
  await expect(page.getByRole('link',{name:'Open at Amazon Music'})).toHaveAttribute('href',list[4])
})
test('blocked provider frame leaves a usable fallback and ambient mix',async({page})=>{
  await page.goto('/')
  await page.evaluate(()=>{const meta=document.createElement('meta');meta.httpEquiv='Content-Security-Policy';meta.content="frame-src 'none'";document.head.append(meta)})
  await button(page,'Audio').click();await button(page,'Rain').click();await button(page,'My Music').click()
  await page.getByLabel('Public music or video URL').fill('https://youtu.be/M7lc1UVf-VE');await button(page,'Review link').click()
  await button(page,'Load player').click()
  await expect(page.getByText('Player unavailable or blocked.')).toBeVisible()
  await expect(page.getByRole('link',{name:'Open at YouTube'})).toBeVisible()
  await button(page,'Sounds').click();await expect(button(page,'Pause mix')).toBeEnabled()
})
test('recipient imports six groups offline while the current session keeps its private priority',async({page})=>{
  await offline(page)
  await page.getByRole('link',{name:'Focus'}).click()
  await button(page,'Timer settings').click();await page.getByLabel('Session priority').fill('PRIVATE recipient priority')
  await button(page,'Apply settings').click();await button(page,'Start focus').click()
  const setup={version:1,name:'Silver Harbor',groups:{
    theme:{Focus:'fern'},clock:{size:'Huge',face:'Digital',palette:'Ember',format:'12-hour',seconds:true,flipClock:true},
    timer:{mode:'Countdown',Focus:8,auto:false,renderer:'Gauge',digits:true,progress:true,tally:'Off'},
    sounds:{ocean:27},music:{track:'tideline'},quotes:{home:false,quoteFocus:true,quoteGroup:'Gratitude'}
  }}
  await page.goto('/#setup='+encodeURIComponent(JSON.stringify(setup)))
  await button(page,'Apply setup').click()
  await page.getByRole('link',{name:'Focus'}).click()
  await expect(page.getByRole('heading',{name:'PRIVATE recipient priority'})).toBeVisible()
  await expect(page.getByRole('timer')).toHaveText(/2[45]:/)
  await expect(page.getByText('Fern Valley',{exact:true})).toBeVisible()
  await button(page,'Your workspace').click();await button(page,'Share setup').click()
  for(const field of ['timer','clock','sounds','music','quotes'])await page.getByLabel(field,{exact:true}).check()
  await button(page,'Create setup link').click()
  const portable=decodeURIComponent(new URL(await page.getByLabel('Portable link').inputValue()).hash.slice(7))
  expect(portable).not.toContain('PRIVATE')
  expect(JSON.parse(portable).groups).toMatchObject(setup.groups)
})

