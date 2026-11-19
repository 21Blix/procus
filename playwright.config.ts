import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'tests/browser',workers:1,timeout:45000,
 use:{baseURL:'http://127.0.0.1:4187',channel:process.env.BROWSER_CHANNEL || (process.platform==='win32'?'msedge':'chromium'),headless:true},
 webServer:{command:'npm exec -- vite preview --config tests/pages-preview.config.ts --host 127.0.0.1 --port 4187 --strictPort',url:'http://127.0.0.1:4187',reuseExistingServer:false}
})

