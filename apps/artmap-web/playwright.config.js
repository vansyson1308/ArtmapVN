import {defineConfig} from '@playwright/test';

const executablePath=process.env.ARTMAP_CHROME;
export default defineConfig({
  testDir:'tests',
  testMatch:'**/*.spec.js',
  timeout:180000,
  workers:1,
  reporter:'list',
  use:{baseURL:'http://127.0.0.1:4173',browserName:'chromium',headless:true,
    launchOptions:executablePath?{executablePath,args:['--enable-unsafe-swiftshader']}:{}},
  webServer:{command:'node --use-env-proxy server.mjs',env:{ARTMAP_PREVIEW_TILES:process.env.ARTMAP_LIVE==='1'&&!process.env.ARTMAP_OFFLINE_ARCHIVES?'1':'0'},url:'http://127.0.0.1:4173',timeout:30000,reuseExistingServer:false},
});
