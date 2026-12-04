// Run from a disposable frontend copy with existing dependencies; no backend/global setup.
import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:'profile.spec.ts',use:{baseURL:'http://127.0.0.1:5197',headless:true},webServer: process.env.ORGANIZER_FIXTURE_DIST ? undefined : {cwd: new URL('../../../', import.meta.url).pathname, command:'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5197',port:5197},reporter:'list'});
