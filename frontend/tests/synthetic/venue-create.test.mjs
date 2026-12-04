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
  artifacts = await mkdtemp('/tmp/attica-venue-create-');
  const result = await build({stdin:{contents:`
    import React from 'react'; import {createRoot} from 'react-dom/client';
    import {MemoryRouter, useLocation} from 'react-router-dom';
    import Venue from './pages/CreateVenuePage';
    function App(){ const loc=useLocation(); return <><div id="route">{loc.pathname}</div><Venue/></>; }
    createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={['/previous','/create/venue']}><App/></MemoryRouter>);
  `,resolveDir:src,loader:'jsx'},bundle:true,write:false,outfile:'/tmp/venue-fixture.js',format:'iife',define:{'process.env.NODE_ENV':'"test"'},plugins:[{name:'fixture-api',setup(build){
    build.onResolve({filter:/AuthContext$/},()=>({path:'fixture-auth',namespace:'auth'}));
    build.onLoad({filter:/.*/,namespace:'auth'},()=>({contents:'export function useAuth(){return {user:{id:42}}}',loader:'js'}));
    build.onResolve({filter:/useAxios$/},()=>({path:'fixture-api',namespace:'fixture'}));
    build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export default function useAxios(){return window.api}',loader:'js'}));
  }}]});
  bundle=result.outputFiles.find(f=>f.path.endsWith('.js')).text;
  const utilities=await require('postcss')([require('tailwindcss')({content:[`${src}/pages/CreateVenuePage.jsx`],theme:{extend:{}}})]).process('@tailwind base; @tailwind utilities;', {from:undefined});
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
      if(path==='/api/locations/locations/?owner=42') {
        if(window.state==='error') throw Error('Synthetic prefill failure');
        const venue={name:'Synthetic hall',address:'42 Example Road',capacity:80,price:1500,parking_info:'Synthetic parking',is_wheelchair_accessible:true,is_indoor:true,is_outdoor:false,latitude:-26.1,longitude:28.2,amenities:[{id:9},12]};
        return {data:window.state==='empty'?[]:window.state==='array'?[venue]:{results:[venue]}};
      }
      throw Error('Unexpected endpoint');
    },post:(path,data,config)=>{
      window.calls.push({path,entries:[...data.entries()].map(([key,value])=>[key,value instanceof File?value.name:value]),config});
      return new Promise((resolve,reject)=>{window.finish=()=>window.rejectPost?reject({response:{data:{detail:'Synthetic vendor rejection'}}}):resolve({data:{id:1}});});
    }};
  },state);
  await page.addScriptTag({content:bundle});return page;
}
async function shot(page,name){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`${artifacts}/${name}.png`,fullPage:true});}

for(const width of [320,390,1440]) test(`venue steps, prefill, payload and retry at ${width}`,async()=>{
 const page=await open(width);
 await expect(page.getByLabel('Venue Name')).toHaveValue('Synthetic hall');
 await expect(page.getByLabel('Capacity')).toHaveValue('80');
 await shot(page,`info-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect(page.getByRole('region',{name:'Media',exact:true})).toBeFocused();
 await expect(page.getByLabel('Latitude')).toHaveValue('-26.1');
 await page.getByLabel('Main Image',{exact:true}).focus();await expect(page.getByLabel('Main Image',{exact:true})).toBeFocused();
 await page.getByLabel('Main Image',{exact:true}).setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9S0AAAAASUVORK5CYII=','base64')});
 await shot(page,`media-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect(page.getByLabel('Wheelchair Accessible')).toBeChecked();
 await expect(page.getByLabel('Indoor',{exact:true})).toBeChecked();
 await expect(page.getByLabel('Outdoor',{exact:true})).not.toBeChecked();
 await shot(page,`amenities-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();await shot(page,`review-${width}`);
 let dialogText;page.on('dialog',async dialog=>{dialogText=dialog.message();await dialog.accept();});
 await page.evaluate(()=>window.rejectPost=true);await page.getByRole('button',{name:'Publish',exact:true}).click();
 await expect(page.getByRole('button',{name:'Saving...'})).toBeDisabled();await page.evaluate(()=>window.finish());
 await expect(page.getByRole('button',{name:'Publish',exact:true})).toBeEnabled();
 assert.equal(dialogText,'Failed to create venue. Please check all required fields.');
 await page.evaluate(()=>window.rejectPost=false);await page.getByRole('button',{name:'Publish',exact:true}).click();await page.evaluate(()=>window.finish());
 await expect(page.locator('#route')).toHaveText('/dashboard/venue');
 const posts=await page.evaluate(()=>window.calls.filter(x=>typeof x==='object'));
 assert.equal(posts.length,2);assert.deepEqual(posts[0],posts[1]);
 assert.deepEqual(posts[0],{path:'/api/locations/locations/',entries:[['name','Synthetic hall'],['address','42 Example Road'],['capacity','80'],['price','1500'],['image','synthetic.png'],['parking_info','Synthetic parking'],['is_wheelchair_accessible','true'],['is_indoor','true'],['is_outdoor','false'],['latitude','-26.1'],['longitude','28.2'],['amenities','9'],['amenities','12']],config:{headers:{'Content-Type':'multipart/form-data'}}});
 await page.close();
});
for(const state of ['empty','error','array'])test(`prefill ${state}, ungated steps and navigation`,async()=>{
 const page=await open(390,state);
 await expect(page.getByLabel('Venue Name')).toHaveValue(state==='array'?'Synthetic hall':'');
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(page.locator('#route')).toHaveText('/previous');await page.close();
});
test('blank optional values preserve payload defaults',async()=>{
 const page=await open(390,'empty');
 for(let i=0;i<3;i++) await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 const post=await page.evaluate(()=>window.calls.find(x=>typeof x==='object'));
 assert.deepEqual(post.entries,[['name',''],['address',''],['capacity',''],['price','0'],['parking_info',''],['is_wheelchair_accessible','false'],['is_indoor','true'],['is_outdoor','false']]);
 await page.close();
});

test('negative price retains the existing alert and prevents posting',async()=>{
 const page=await open(390,'empty');
 await page.getByLabel('Price per day (ZAR)').fill('-1');
 for(let i=0;i<3;i++) await page.getByRole('button',{name:'Next',exact:true}).click();
 let message;page.on('dialog',async dialog=>{message=dialog.message();await dialog.accept();});
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 await expect(page.getByRole('button',{name:'Publish',exact:true})).toBeEnabled();
 assert.equal(message,'Price must be a valid non-negative number.');
 assert.equal(await page.evaluate(()=>window.calls.filter(x=>typeof x==='object').length),0);
 await page.close();
});
