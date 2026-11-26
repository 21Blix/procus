import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'./sync',outputDir:'test-results-sync',workers:1,timeout:120000,
 use:{baseURL:'http://127.0.0.1:4193',channel:process.env.BROWSER_CHANNEL||(process.platform==='win32'?'msedge':'chromium'),headless:true},
 webServer:{command:'npm run preview:sync-test',url:'http://127.0.0.1:4193',cwd:process.cwd(),reuseExistingServer:false,timeout:120000}
})
