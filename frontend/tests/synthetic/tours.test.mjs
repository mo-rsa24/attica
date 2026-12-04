// Offline browser fixture. No app server, credentials or live services.
import {before, after, test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdtemp, readFile} from 'node:fs/promises';
import {chromium, expect} from '@playwright/test';
const require=createRequire(import.meta.url);
const {build}=createRequire(require.resolve('vite'))('esbuild');
const src=fileURLToPath(new URL('../../src/',import.meta.url));
let browser,bundle,css,artifacts;
before(async()=>{
 artifacts=await mkdtemp('/tmp/attica-tours-');
 const result=await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {MemoryRouter,Routes,Route} from 'react-router-dom';import Tours from './Tours';import Detail from './TourDetailPage';createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={[window.entry]}><Routes><Route path='/tours' element={<Tours/>}/><Route path='/tours/:id' element={<Detail/>}/><Route path='/artists/:id' element={<h1>Artist profile fixture</h1>}/></Routes></MemoryRouter>);`,resolveDir:src,loader:'jsx'},bundle:true,write:false,outfile:'/tmp/tours-fixture.js',format:'iife',define:{'process.env.NODE_ENV':'"test"'}});
 bundle=result.outputFiles.find(f=>f.path.endsWith('.js')).text;
 css=(await readFile(`${src}/styles/tokens.css`,'utf8'))+'\nbody{margin:0;font-family:Arial}button,input{font:inherit}button{cursor:pointer}p,dd{margin:0}a{color:inherit}'+result.outputFiles.find(f=>f.path.endsWith('.css')).text;
 browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();console.log(`Screenshots: ${artifacts}`);});
const artists=[{id:101,name:'Synthetic Echo',genres:'Jazz',bio:'Fictional artist biography.',tour_start_date:'2027-01-02',tour_end_date:'2027-02-03',tour_cities:['Example City','Sample Bay'],tour_clubs:['Fiction Hall'],general_ticket_price:'125',email:'PRIVATE_SENTINEL',phone:'PRIVATE_PHONE'}, {id:102,name:'Synthetic Pulse',genres:'House',tour_cities:'Imaginary Town',tour_clubs:'Test Club'}, {id:103,name:'Ineligible Artist',genres:'Jazz'}, {id:104,name:'Date Only',tour_start_date:'2028-01-01'}];
async function open(width=390,state='loaded',entry='/tours'){
 const page=await browser.newPage({viewport:{width,height:900}});
 await page.route('**/*',route=>route.abort());
 await page.setContent('<div id="root"></div>');await page.addStyleTag({content:css});
 await page.evaluate(({artists,state,entry})=>{window.entry=entry;window.calls=[];window.fetch=async path=>{window.calls.push(path);if(state==='loading')return new Promise(()=>{});if(state==='error')return {ok:false};let body=path==='/api/artists/artists/'?(state==='empty'?[]:state==='array'?artists:{results:artists}):artists.find(a=>String(a.id)===path.split('/').filter(Boolean).at(-1));return {ok:!!body,json:async()=>body};};},{artists,state,entry});
 await page.addScriptTag({content:bundle});return page;
}
async function shot(page,name){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(!(await page.locator('body').innerText()).includes('PRIVATE_'));await page.screenshot({path:`${artifacts}/${name}.png`,fullPage:true});}
for(const width of [320,390,768,1440])test(`browse, search and artist route at ${width}`,async()=>{
 const page=await open(width);
 await expect(page.getByRole('status')).toHaveText('Showing 3 tours');
 await expect(page.getByText('Ineligible Artist')).toHaveCount(0);await shot(page,`browse-${width}`);
 const search=page.getByRole('searchbox',{name:'Search tours'});await search.focus();await expect(search).toBeFocused();
 for(const term of ['echo','jazz','sample bay','fiction hall']){await search.fill(` ${term} `);await expect(page.getByRole('status')).toHaveText('Showing 1 tour');}
 await search.fill('absent');await expect(page.getByText('No tours found.')).toBeVisible();await page.getByRole('button',{name:'Clear search'}).click();
 await page.getByRole('link',{name:'Open Synthetic Echo tour guide'}).click();
 await expect(page.getByRole('heading',{name:'Tour itinerary'})).toBeVisible();await expect(page.locator('.tours-stops li')).toHaveCount(2);await expect(page.locator('.tours-stops li').nth(1)).toContainText('Fiction Hall');
 assert.deepEqual(await page.evaluate(()=>window.calls),['/api/artists/artists/']);await shot(page,`detail-${width}`);
 await page.getByRole('button',{name:'Next story'}).click();await expect(page.locator('.tours-story')).toContainText('2 / 3');await page.getByRole('button',{name:'Next story'}).press('ArrowLeft');await expect(page.locator('.tours-story')).toContainText('1 / 3');
 await page.getByRole('link',{name:'View artist profile'}).click();await expect(page.getByRole('heading',{name:'Artist profile fixture'})).toBeVisible();await page.close();
});
for(const state of ['loading','error','empty','array'])test(`list ${state}`,async()=>{const page=await open(390,state);await expect(page.getByText(state==='loading'?'Loading tours…':state==='error'?'Unable to load tours right now. Please try again.':state==='empty'?'No tours found.':'Showing 3 tours')).toBeVisible();await shot(page,`list-${state}`);await page.close();});
for(const [state,id,text] of [['loaded',101,'Tour itinerary'],['loaded',104,'Stops are being finalized. Check back soon for the full route.'],['loaded',103,'This artist has not published a tour guide yet.'],['error',101,'Unable to load this tour right now.'],['loading',101,'Loading tour…']])test(`direct artist ${id} ${state}`,async()=>{const page=await open(390,state,`/tours/${id}`);await expect(page.getByText(text,{exact:true})).toBeVisible();assert.deepEqual(await page.evaluate(()=>window.calls),[`/api/artists/artists/${id}/`]);await shot(page,`direct-${id}-${state}`);await page.getByRole('link',{name:'Back to tours'}).click();await expect(page.getByRole('heading',{name:'Follow the music.'})).toBeVisible();await page.close();});
