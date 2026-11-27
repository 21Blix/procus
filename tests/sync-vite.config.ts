import {defineConfig,mergeConfig} from 'vite'
import base from '../vite.config'
export default mergeConfig(base,defineConfig({
  build:{outDir:'dist-sync',rollupOptions:{input:{index:'index.html',harness:'tests/sync/harness.ts'},preserveEntrySignatures:'strict',output:{entryFileNames:chunk=>chunk.name==='harness'?'test-harness.js':'assets/[name]-[hash].js'}}},
  plugins:[{name:'interrupt-after-first-durable-page',enforce:'pre',transform(source,id){
    // Replay every scheduled room callback while SDK transport and emulator time stay real.
    if(id.endsWith('/src/RoomPanel.tsx'))return `
      const timers=new Map();
      function roomInterval(callback,ms){
        const handle=window.setInterval(callback,ms);
        timers.set(handle,{callback,ms,next:(window.roomVirtualTime||0)+ms});return handle;
      }
      function stopRoomInterval(handle){timers.delete(handle);window.clearInterval(handle)}
      window.advanceRoomTime=(delta)=>{
        const end=(window.roomVirtualTime||0)+delta;
        let fired=0;
        while(timers.size){
          const next=Math.min(...Array.from(timers.values(),t=>t.next));
          if(next>end)break;
          window.roomVirtualTime=next;
          for(const t of timers.values())if(t.next===next){t.next+=t.ms;t.callback();fired++}
        }
        window.roomVirtualTime=end;return fired;
      };
    `+source.replaceAll('setInterval(', 'roomInterval(').replaceAll('clearInterval(', 'stopRoomInterval(')
    if(id.endsWith('/src/rooms/service.ts'))return source.replace('performance.timeOrigin+performance.now()', 'performance.timeOrigin+performance.now()+(window.roomVirtualTime||0)')
    if(!id.endsWith('/src/sync/account.ts'))return
    return source.replace('await sync.start()',`if(sessionStorage.getItem('interrupt-page')){
      sessionStorage.removeItem('interrupt-page');sync.afterPage=()=>{sync!.afterPage=undefined;throw Error('Interrupted hydration')}
    };await sync.start()`)
  }}]
}))
