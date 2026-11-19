import {readdir,writeFile} from 'node:fs/promises'
import {resolve,relative,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'

const root=resolve('test-results')
const files=(await readdir(root,{recursive:true,withFileTypes:true}))
  .filter(f=>f.isFile()&&f.name.endsWith('.png'))
const entry=name=>{
  const file=files.find(f=>f.name===name+'.png')
  if(!file)throw Error('Missing browser capture '+name)
  return relative(root,join(file.parentPath,file.name)).replaceAll('\\','/')
}
const sizes=['360x740','390x844','768x1024','1024x768','1440x900','640x360']
const css='*{box-sizing:border-box}body{margin:0;padding:28px;background:#0c1420;color:#f4f7fb;font:16px system-ui}h1{font-size:27px;margin:0 0 8px}h2{font-size:18px;margin:18px 0 8px;color:#a4eadb}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}a{color:inherit;text-decoration:none;background:#172536;border-radius:8px;padding:8px;display:grid;gap:5px}img{width:100%;height:160px;object-fit:contain;background:#101b28}a:focus-visible{outline:3px solid #ffe49c}@media(max-width:620px){.grid{grid-template-columns:1fr 1fr}}'
const card=(name,label=name)=>{const url=entry(name);return '<a href="'+url+'"><img alt="'+label+'" src="'+url+'"/><span>'+label+'</span></a>'}
const matrix=sizes.map(size=>'<h2>'+size.replace('x',' × ')+'</h2><div class="grid">'+['Home','Focus','Ambient'].map(v=>card(v+'-'+size,v==='Focus'?'Running Focus':v)).join('')+'</div>').join('')
const sections=[
  ['Timer previews and settings',['Renderers-0','Renderers-50','Renderers-100','Scene-picker','Keyboard-scene']],
  ['Access and responsive checks',['Permission-denied','Zoom-200','Soft-keyboard-layout']],
  ['Existing local tools',['two-subtask-eta','recovered-notebook','Stats-empty','Stats-populated']]
]
const details=sections.map(([title,names])=>'<h2>'+title+'</h2><div class="grid">'+names.map(n=>card(n)).join('')+'</div>').join('')
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Procus viewport captures</title><style>'+css+'</style><main id="matrix"><h1>Procus · Offline viewport captures</h1>'+matrix+'</main>'+details+'</html>'
const index=join(root,'appearance-gallery.html')
await writeFile(index,html)
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||(process.platform==='win32'?'msedge':'chromium')})
try{
  const page=await browser.newPage({viewport:{width:1080,height:900}})
  await page.goto(pathToFileURL(index).href)
  await page.locator('#matrix').screenshot({path:join(root,'appearance-viewports.png')})
}finally{await browser.close()}
console.log('Viewport gallery written to '+index)
