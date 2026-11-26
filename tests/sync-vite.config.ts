import {defineConfig,mergeConfig} from 'vite'
import base from '../vite.config'
export default mergeConfig(base,defineConfig({
  build:{outDir:'dist-sync',rollupOptions:{input:{index:'index.html',harness:'tests/sync/harness.ts'},preserveEntrySignatures:'strict',output:{entryFileNames:chunk=>chunk.name==='harness'?'test-harness.js':'assets/[name]-[hash].js'}}},
  plugins:[{name:'interrupt-after-first-durable-page',enforce:'pre',transform(source,id){
    if(!id.endsWith('/src/sync/account.ts'))return
    return source.replace('await sync.start()',`if(sessionStorage.getItem('interrupt-page')){
      sessionStorage.removeItem('interrupt-page');sync.afterPage=()=>{sync!.afterPage=undefined;throw Error('Interrupted hydration')}
    };await sync.start()`)
  }}]
}))
