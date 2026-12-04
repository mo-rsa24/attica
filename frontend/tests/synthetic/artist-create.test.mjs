// Offline fixture: all API calls are stubbed; every browser network request is blocked.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdtemp } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve('vite'))('esbuild');
const src = fileURLToPath(new URL('../../src/', import.meta.url));
let browser, bundle, css, artifacts;
before(async () => {
  artifacts = await mkdtemp('/tmp/attica-artist-create-');
  const result = await build({stdin:{contents:`
    import React from 'react'; import {createRoot} from 'react-dom/client';
    import {MemoryRouter, useLocation} from 'react-router-dom';
    import Artist from './pages/CreateArtistPage';
    function App(){ const loc=useLocation(); return <><div id="route">{loc.pathname}</div><Artist/></>; }
    createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={['/previous','/create/artist']}><App/></MemoryRouter>);
  `,resolveDir:src,loader:'jsx'},bundle:true,write:false,outfile:'/tmp/artist-fixture.js',format:'iife',define:{'process.env.NODE_ENV':'"test"'},plugins:[{name:'fixture-api',setup(build){
    build.onResolve({filter:/AuthContext$/},()=>({path:'fixture-auth',namespace:'auth'}));
    build.onLoad({filter:/.*/,namespace:'auth'},()=>({contents:'export function useAuth(){return {user:{id:42,email:"synthetic@example.test"}}}',loader:'js'}));
    build.onResolve({filter:/useAxios$/},()=>({path:'fixture-api',namespace:'fixture'}));
    build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export default function useAxios(){return window.api}',loader:'js'}));
  }}]});
  bundle=result.outputFiles.find(f=>f.path.endsWith('.js')).text;
  const utilities=await require('postcss')([require('tailwindcss')({content:[`${src}/pages/CreateArtistPage.jsx`],theme:{extend:{}}})]).process('@tailwind base; @tailwind utilities;', {from:undefined});
  css=utilities.css+result.outputFiles.find(f=>f.path.endsWith('.css')).text;
  browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();console.log(`Screenshots: ${artifacts}`);});
async function open(width, state='loaded'){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('**/*',r=>r.abort());
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({content:css});
  await page.evaluate(state=>{
    window.calls=[];window.state=state;
    window.api={get:async path=>{
      window.calls.push(path);
      if(path==='/api/artists/artists/?user=42') {
        if(window.state==='error') throw Error('Synthetic prefill failure');
        const artist={id:7,name:'Synthetic act',bio:'Synthetic bio',genres:'Jazz',contact_email:'synthetic@example.test',phone_number:'0000000000',instagram_handle:'@synthetic',profile_image:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',booking_fee:'100',booking_fee_min:'80',booking_fee_max:'120',availability:{booking_fee_option:'range',booking_notes:'Synthetic terms',available_days:['Friday'],blackout_dates:['2026-12-01'],notes:'Synthetic availability'},tour_start_date:'2026-12-02',tour_end_date:'2026-12-03',tour_cities:['Durban'],tour_clubs:['Origin (Durban)'],general_ticket_price:'50'};
        return {data:window.state==='empty'?[]:window.state==='array'?[artist]:{results:[artist]}};
      }
      throw Error('Unexpected endpoint');
    },post:(path,data,config)=>{
      window.calls.push({method:window.method || 'post',path,entries:[...data.entries()].map(([key,value])=>[key,value instanceof File?value.name:value]),config});
      return new Promise((resolve,reject)=>{window.finish=()=>window.rejectPost?reject({response:{data:{detail:'Synthetic vendor rejection'}}}):resolve({data:{id:1}});});
    }};
    window.api.patch=(...args)=>{window.method='patch';return window.api.post(...args);};
  },state);
  await page.addScriptTag({content:bundle});return page;
}
async function shot(page,name){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`${artifacts}/${name}.png`,fullPage:true});}


for(const width of [320,390,1440]) test(`artist steps, keyboard upload and create payload at ${width}`,async()=>{
 const page=await open(width,'empty');
 await expect(page.getByLabel('Artist / Stage Name')).toHaveValue('');
 await page.getByLabel('Artist / Stage Name').fill(' Synthetic act ');
 await shot(page,`identity-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect(page.getByRole('region',{name:'Branding',exact:true})).toBeFocused();
 await page.getByLabel('Profile Image',{exact:true}).focus();
 await expect(page.getByLabel('Profile Image',{exact:true})).toBeFocused();
 await page.getByLabel('Profile Image',{exact:true}).setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9S0AAAAASUVORK5CYII=','base64')});
 await shot(page,`branding-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByLabel('Booking Fee Min (ZAR)').fill('80');await page.getByLabel('Booking Fee Max (ZAR)').fill('120');
 await shot(page,`pricing-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByLabel('Available Days').click();await page.getByRole('option',{name:'Friday',exact:true}).click();await page.keyboard.press('Escape');
 await page.getByLabel('Blackout Dates').fill('2026-12-01, 2026-12-02');
 await shot(page,`availability-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();await shot(page,`tour-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();await shot(page,`review-${width}`);
 let message;page.on('dialog',async d=>{message=d.message();await d.accept();});
 await page.evaluate(()=>window.rejectPost=true);await page.getByRole('button',{name:'Create Profile',exact:true}).click();
 await expect(page.getByRole('button',{name:'Saving profile...'})).toBeDisabled();await page.evaluate(()=>window.finish());
 await expect(page.getByRole('button',{name:'Create Profile',exact:true})).toBeEnabled();assert.equal(message,'Synthetic vendor rejection');
 await page.evaluate(()=>window.rejectPost=false);await page.getByRole('button',{name:'Create Profile',exact:true}).click();await page.evaluate(()=>window.finish());
 await expect(page.locator('#route')).toHaveText('/dashboard/artist');
 const posts=await page.evaluate(()=>window.calls.filter(x=>typeof x==='object'));assert.deepEqual(posts[0],posts[1]);
 assert.equal(posts[0].path,'/api/artists/artists/');assert.equal(posts[0].method,'post');
 assert.deepEqual(Object.fromEntries(posts[0].entries),{name:'Synthetic act',bio:'',genres:'',profile_image:'synthetic.png',booking_fee_min:'80',booking_fee_max:'120',contact_email:'synthetic@example.test',phone_number:'',instagram_handle:'',availability:JSON.stringify({booking_fee_option:'range',booking_notes:'',available_days:['Friday'],blackout_dates:['2026-12-01','2026-12-02'],notes:''}),tour_cities:'[]',tour_clubs:'[]'});
 await page.close();
});
for(const state of ['loaded','array'])test(`existing profile ${state} preserves prefill and update`,async()=>{
 const page=await open(390,state);
 await expect(page.getByRole('button',{name:'Save Profile',exact:true})).toBeVisible();
 await page.getByLabel('Show all profile questions').check();
 await expect(page.getByLabel('Artist / Stage Name')).toHaveValue('Synthetic act');
 await page.getByLabel('Show all profile questions').uncheck();
 await page.getByRole('button',{name:'Save Profile',exact:true}).click();
 const post=await page.evaluate(()=>window.calls.find(x=>typeof x==='object'));
 assert.equal(post.path,'/api/artists/artists/7/');assert.equal(post.method,'patch');
 const data=Object.fromEntries(post.entries);assert.equal(data.name,'Synthetic act');assert.equal(data.profile_image,undefined);
 assert.deepEqual(JSON.parse(data.availability),{booking_fee_option:'range',booking_notes:'Synthetic terms',available_days:['Friday'],blackout_dates:['2026-12-01'],notes:'Synthetic availability'});
 assert.equal(data.tour_cities,'["Durban"]');assert.equal(data.tour_clubs,'["Origin (Durban)"]');assert.equal(data.general_ticket_price,'50');
 await page.evaluate(()=>window.finish());await expect(page.locator('#route')).toHaveText('/dashboard/artist');await page.close();
});
test('prefill failure retains form, validation and navigation',async()=>{
 const page=await open(320,'error');await expect(page.getByLabel('Artist / Stage Name')).toHaveValue('');
 for(let i=0;i<5;i++)await page.getByRole('button',{name:'Next',exact:true}).click();
 let message;page.on('dialog',async d=>{message=d.message();await d.accept();});
 await page.getByRole('button',{name:'Create Profile',exact:true}).click();assert.equal(message,'Artist / Stage Name is required.');
 for(let i=0;i<5;i++)await page.getByRole('button',{name:'Back',exact:true}).click();
 await page.getByLabel('Artist / Stage Name').fill('Synthetic');
 for(let i=0;i<5;i++)await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByRole('button',{name:'Create Profile',exact:true}).click();assert.equal(message,'For fee range pricing, provide both minimum and maximum fee.');
 assert.equal(await page.evaluate(()=>window.calls.filter(x=>typeof x==='object').length),0);
 for(let i=0;i<5;i++)await page.getByRole('button',{name:'Back',exact:true}).click();
 await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.locator('#route')).toHaveText('/previous');await page.close();
});
