// Entirely offline: real page and API wrapper, synthetic auth and fetch responses.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFile, mkdtemp } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve('vite'))('esbuild');
const postcss = require('postcss');
const tailwindcss = require('tailwindcss');
const src = fileURLToPath(new URL('../../src/', import.meta.url));
let browser, bundle, css, artifacts;
before(async () => {
  artifacts = await mkdtemp('/tmp/attica-planner-');
  const result = await build({ stdin: { contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {MemoryRouter} from 'react-router-dom';import Page from './pages/SchedulingPlannerPage';createRoot(document.getElementById('root')).render(<MemoryRouter><Page/></MemoryRouter>);`, resolveDir: src, loader: 'jsx' }, bundle: true, write: false, outfile: '/tmp/planner.js', format: 'iife', define: { 'process.env.NODE_ENV': '"test"' }, plugins: [{name:'mock-auth', setup(b) { b.onResolve({filter:/AuthContext$/}, () => ({path:'auth',namespace:'mock'})); b.onLoad({filter:/.*/,namespace:'mock'}, () => ({contents:'export const useAuth = () => window.fixtureAuth;'})); }}] });
  bundle = result.outputFiles.find(f => f.path.endsWith('.js')).text;
  const utilities = await postcss([tailwindcss({content:[`${src}/pages/SchedulingPlannerPage.jsx`, `${src}/components/scheduling/CalendarTimeline.jsx`],corePlugins:{preflight:true}})]).process('@tailwind base;@tailwind components;@tailwind utilities;', {from:undefined});
  css = await readFile(`${src}/styles/tokens.css`, 'utf8') + '\n' + utilities.css + '\n' + result.outputFiles.find(f => f.path.endsWith('.css')).text;
  browser = await chromium.launch({headless:true});
});
after(async () => { await browser?.close(); console.log(`Screenshots: ${artifacts}`); });
async function open(width=390, role='organizer', state='loaded') {
  const page = await browser.newPage({viewport:{width,height:900}});
  await page.route('**/*', route => route.abort());
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({content:css});
  await page.evaluate(({role,state}) => {
    window.fixtureAuth = {user:{id:1,roles:role==='organizer'?['EVENT_ORGANIZER']:['ARTIST']},tokens:role==='guest'?null:{access:'synthetic-token'}};
    window.calls=[];
    const slot={start_at:'2027-01-02T12:00:00Z',end_at:'2027-01-02T16:00:00Z',capacity_remaining:10};
    window.fetch = async (url, options={}) => {
      window.calls.push({url,method:options.method||'GET',body:options.body?JSON.parse(options.body):null});
      if(state==='loading') return new Promise(()=>{});
      let body={};
      if(url==='/api/events/my-events/') body={published:role==='organizer'?[{id:10,name:'Synthetic gathering'}]:[],drafts:[]};
      else if(url==='/api/scheduling/resources/') body=role==='provider'?[{id:20,owner:1,display_name:'Fictional studio',resource_type:'artist'}]:[];
      else if(url.includes('/calendar/')) body={results:state==='empty'?[]:[{id:30,type:'booking',title:'Synthetic booking',status:'confirmed',start_at:slot.start_at,end_at:slot.end_at,event_id:10,resource_id:20}]};
      else if(url.includes('/availability/search/')) body={results:[{resource_id:20,display_name:'Fictional studio',resource_type:'venue',booking_mode:'instant',timezone:'UTC',windows:[slot]}]};
      else if(url.includes('/requests/?')) body=[{id:40,event:10,organizer:2,resource:20,status:'pending',requested_start_at:slot.start_at,requested_end_at:slot.end_at}];
      const ok=!(state==='error' && url.includes('/calendar/'));
      return {ok,status:ok?200:500,headers:{get:()=> 'application/json'},json:async()=>ok?body:{detail:'Synthetic calendar failure'}};
    };
  },{role,state});
  await page.addScriptTag({content:bundle});
  return page;
}
for(const width of [320,390,768,1440]) test(`organizer layout and actions ${width}`, async () => {
  const page=await open(width);
  await expect(page.getByText('Synthetic booking',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Search Availability'}).click();
  await expect(page.getByText('Fictional studio',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Send Request'}).click();
  await expect(page.getByRole('status')).toContainText('Request sent');
  await page.getByRole('button',{name:'Book Now'}).click();
  await expect(page.getByRole('status')).toContainText('Booking confirmed');
  const posts=await page.evaluate(()=>window.calls.filter(c=>c.method==='POST'));
  assert.equal(posts.length,2);assert.equal(posts[0].body.event_id,10);assert.equal(posts[0].body.resource_id,20);
  page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.method==='POST').length),2);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('cancelled');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:`${artifacts}/planner-${width}.png`,fullPage:true});await page.close();
});
test('provider scope and inbox retain approval and decline prompt',async()=>{
  const page=await open(390,'provider');
  await expect(page.getByRole('heading',{name:'Provider Request Inbox'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Search Availability'})).toHaveCount(0);
  await page.getByRole('button',{name:'Approve',exact:true}).click();await expect(page.getByRole('status')).toContainText('Approved');
  page.once('dialog',d=>d.accept('Synthetic reason'));await page.getByRole('button',{name:'Decline',exact:true}).click();await expect(page.getByRole('status')).toContainText('Declined');
  assert.ok(await page.evaluate(()=>window.calls.some(c=>c.url.includes('scope=resource'))));await page.close();
});
for(const state of ['loading','empty','error']) test(`state ${state}`,async()=>{
 const page=await open(390,'organizer',state);
 await expect(page.getByText(state==='loading'?'Loading scheduling planner...':state==='empty'?'No requests or bookings in this range yet.':'Synthetic calendar failure',{exact:true})).toBeVisible();await page.close();
});
test('signed-out gate makes no requests',async()=>{const page=await open(390,'guest');await expect(page.getByRole('button',{name:'Go to Login'})).toBeVisible();assert.deepEqual(await page.evaluate(()=>window.calls),[]);await page.close();});
