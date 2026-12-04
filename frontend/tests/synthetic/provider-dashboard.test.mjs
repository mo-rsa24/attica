// Offline: synthetic identity/data, no server, and all browser network blocked.
// Optional ATTICA_TEST_DEPS points to an existing dependency directory; never installs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.ATTICA_TEST_DEPS ? `${process.env.ATTICA_TEST_DEPS}/package.json` : import.meta.url);
const { build } = require('esbuild');
const { chromium } = require('@playwright/test');
const postcss = require('postcss');
const tailwind = require('tailwindcss');
const src = fileURLToPath(new URL('../../src/', import.meta.url));

test('provider workspace: offline roles, states, keyboard, forms and narrow layout', async () => {
  const result = await build({stdin:{contents:`
    import React from 'react'; import {createRoot} from 'react-dom/client';
    import {MemoryRouter} from 'react-router-dom'; import Dashboard from './ProviderDashboard';
    createRoot(document.getElementById('root')).render(<MemoryRouter><Dashboard/></MemoryRouter>);
  `,resolveDir:src,loader:'jsx'},bundle:true,write:false,outfile:'/tmp/provider-fixture.js',jsx:'automatic',
  nodePaths:process.env.ATTICA_TEST_DEPS ? [process.env.ATTICA_TEST_DEPS] : [],
  plugins:[{name:'synthetic-auth',setup(b){b.onResolve({filter:/AuthContext$/},()=>({path:'auth',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`export const useAuth=()=>({tokens:{access:'synthetic'},user:{id:7,username:'synthetic',roles:[window.fixture.role]},currentRole:window.fixture.role});`}));}}]});
  const config = require(`${src}/../tailwind.config.js`);
  const utilities = await postcss([tailwind({...config,content:[`${src}/ProviderDashboard.jsx`,`${src}/components/**/*.jsx`]})]).process('@tailwind base; @tailwind components; @tailwind utilities;', {from:undefined});
  const css = readFileSync(`${src}/styles/tokens.css`,'utf8') + utilities.css + result.outputFiles.find(f=>f.path.endsWith('.css')).text;
  const browser = await chromium.launch({headless:true});
  try {
    for (const role of ['ARTIST','SERVICE_PROVIDER','VENUE_MANAGER']) {
      for (const state of ['populated','empty','error','loading']) {
        const page = await browser.newPage({viewport:{width:320,height:900},serviceWorkers:'block'});
        await page.route('**/*',r=>r.abort());
        await page.setContent('<html><head></head><body><div id="root"></div></body></html>');
        await page.addStyleTag({content:css});
        await page.evaluate(({role,state})=>{
          window.fixture={role}; window.calls=[];
          window.fetch=async (url,options={})=>{
            window.calls.push({url:String(url),body:options.body});
            if(state==='loading') return new Promise(()=>{});
            if(state==='error') return new Response('{}',{status:500});
            let rows=[];
            if(state==='populated') {
              if(String(url).includes('/resources/')) rows=[{id:1,display_name:'Synthetic resource'}];
              else if(String(url).includes('/requests/')) rows=[{id:2,event_title:'Synthetic request',status:'pending',requested_start_at:'2099-12-12T18:00:00Z',requested_end_at:'2099-12-12T20:00:00Z',expires_at:'2099-12-01T00:00:00Z'}];
              else rows=[{id:3,name:'Synthetic listing',event_name:'Synthetic booking',chatroom_id:4,status:'confirmed',start_at:'2099-12-12T18:00:00Z',end_at:'2099-12-12T20:00:00Z'}];
            }
            return new Response(JSON.stringify(String(url).includes('/vendors/')?{services:rows}:rows),{status:200});
          };
          window.WebSocket=class {constructor(){throw new Error('Network blocked');}};
          window.XMLHttpRequest=class {constructor(){throw new Error('Network blocked');}};
        },{role,state});
        await page.addScriptTag({content:result.outputFiles.find(f=>f.path.endsWith('.js')).text});
        await page.getByRole('heading',{level:1}).waitFor();
        if(state==='populated') {
          await page.getByRole('button',{name:'Propose different terms'}).click();
          await page.getByLabel('Proposed start').waitFor();
          assert.equal(await page.getByRole('form',{name:'Propose different terms'}).count(),1);
          await page.getByRole('button',{name:'Cancel',exact:true}).click();
          await page.getByRole('tab',{name:/Requests/}).focus();
          await page.keyboard.press('ArrowRight');
          assert.equal(await page.getByRole('tab',{name:/Bookings/,exact:false}).first().getAttribute('aria-selected'),'true');
          await page.keyboard.press('End');
          await page.getByText(role==='ARTIST'?'Synthetic booking':'Synthetic listing',{exact:true}).waitFor();
          const target=role==='ARTIST'?'/dm/4':role==='VENUE_MANAGER'?'/locations/3':'/services/3';
          assert.equal(await page.locator(`a[href="${target}"]`).count(),1);
        } else if(state==='error') await page.getByText('Could not load your requests. Please try again.').waitFor();
        else if(state==='empty') await page.getByText('No booking requests awaiting your reply.').waitFor();
        else assert.ok(await page.getByRole('status').count()>0);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${role}/${state}: mobile overflow`);
        await page.setViewportSize({width:1440,height:1000});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await page.close();
      }
    }
  } finally {await browser.close();}
});
