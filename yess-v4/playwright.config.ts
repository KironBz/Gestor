import {demo} from './src/core/ledger'
import {key} from './src/services/local'
import {defineConfig} from '@playwright/test'
export default defineConfig({
  testMatch:'**/*.spec.ts',
  workers:1,
  use:{storageState:{cookies:[],origins:[{origin:'http://127.0.0.1:4173',localStorage:[{name:key,value:JSON.stringify(demo())}]}]},baseURL:'http://127.0.0.1:4173', launchOptions:{executablePath:process.env.CHROMIUM_PATH}},
  webServer:{command:'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',url:'http://127.0.0.1:4173'}
})
