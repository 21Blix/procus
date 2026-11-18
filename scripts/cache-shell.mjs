import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(x=>x.isFile()&&x.name!=='sw.js')
const urls=[], hash=createHash('sha256')
for(const file of files){
  const path=(file.parentPath+'/'+file.name).replaceAll('\\','/')
  urls.push('./'+path.split('dist/').at(-1))
  hash.update(await readFile(path))
}
await writeFile('dist/sw.js',`const cacheName="procus-shell-${hash.digest('hex').slice(0,16)}";
const urls=${JSON.stringify(urls)};
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(urls)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('procus-shell-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==location.origin)return;
  event.respondWith(caches.open(cacheName).then(async c=>(await c.match(event.request.mode==='navigate'?'./index.html':event.request,{ignoreVary:true}))??fetch(event.request)));
});`)
