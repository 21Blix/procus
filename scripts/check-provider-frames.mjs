// Opt-in live observation. Only public provider players, no accounts or credentials.
import {chromium} from '@playwright/test'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||(process.platform==='win32'?'msedge':'chromium')})
const examples=[
  'https://open.spotify.com/track/0Lr4kGOYn9l83EjuK6cZFQ',
  'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
  'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
  'https://music.apple.com/us/album/1989-taylors-version/1708308989',
  'https://music.apple.com/us/playlist/todays-hits/pl.f4d106fed2bd41149aaacabb233eb5eb',
  'https://music.apple.com/us/album/i-wanna-dance-with-somebody/840431884?i=840431935',
  'https://soundcloud.com/forss/flickermood',
  'https://soundcloud.com/forss/sets/ecclesia',
  'https://music.amazon.com/albums/B0D1HQW1PK',
  'https://www.youtube.com/watch?v=M7lc1UVf-VE',
  'https://www.youtube.com/playlist?list=PLC77007E23FF423C6'
]
try{
  await Promise.all(examples.map(async url=>{
    const page=await browser.newPage()
    const documents=[],firebase=[]
    page.on('request',r=>{if(/firebase|firestore|identitytoolkit|securetoken/i.test(new URL(r.url()).hostname))firebase.push(new URL(r.url()).hostname)})
    page.on('response',r=>{if(r.request().resourceType()==='document'&&new URL(r.url()).hostname!=='127.0.0.1')documents.push(r.status())})
    page.on('requestfailed',r=>{if(r.resourceType()==='document')documents.push(r.failure()?.errorText)})
    await page.goto('http://127.0.0.1:4173')
    await page.getByRole('button',{name:'Audio',exact:true}).click()
    await page.getByRole('button',{name:'My Music'}).click()
    await page.getByLabel('Public music or video URL').fill(url)
    await page.getByRole('button',{name:'Review link'}).click()
    await page.getByRole('button',{name:'Load player'}).click()
    const frame=page.frameLocator('iframe')
    let result='No visible play control within 20 seconds'
    try{
      const play=frame.getByRole('button',{name:/^(?:play|preview)(?! on Spotify)/i}).or(frame.getByTitle(/^play$/i)).first()
      await play.waitFor({state:'visible',timeout:20000})
      result='Visible control: '+(await play.getAttribute('aria-label')??await play.getAttribute('title')??await play.innerText())
      await play.click({timeout:5000})
      const pause=frame.getByRole('button',{name:/pause/i}).or(frame.getByTitle(/^pause$/i)).first()
      if(await pause.waitFor({timeout:7000}).then(()=>true,()=>false))result+='; pause control observed after play'
    }catch{/* Inspect visible provider feedback even when no play control exists. */}
    const feedback=await frame.locator('body').innerText({timeout:3000}).catch(()=>'Frame inaccessible')
    const media=await frame.locator('video,audio').evaluateAll(nodes=>nodes.map(n=>({time:n.currentTime,paused:n.paused}))).catch(()=>[])
    console.log(JSON.stringify({url,documents,result,media,firebase,feedback:feedback.slice(0,200)}))
    await page.close()
  }))
}finally{await browser.close()}

