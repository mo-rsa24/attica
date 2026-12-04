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
  artifacts = await mkdtemp('/tmp/attica-service-create-');
  const result = await build({stdin:{contents:`
    import React from 'react'; import {createRoot} from 'react-dom/client';
    import {MemoryRouter, useLocation} from 'react-router-dom';
    import Service from './pages/CreateServicePage';
    function App(){ const loc=useLocation(); return <><div id="route">{loc.pathname}</div><Service/></>; }
    createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={['/previous','/create/service']}><App/></MemoryRouter>);
  `,resolveDir:src,loader:'jsx'},bundle:true,write:false,outfile:'/tmp/service-fixture.js',format:'iife',define:{'process.env.NODE_ENV':'"test"'},plugins:[{name:'fixture-api',setup(build){
    build.onResolve({filter:/useAxios$/},()=>({path:'fixture-api',namespace:'fixture'}));
    build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export default function useAxios(){return window.api}',loader:'js'}));
  }}]});
  bundle=result.outputFiles.find(f=>f.path.endsWith('.js')).text;
  const utilities=await require('postcss')([require('tailwindcss')({content:[`${src}/pages/CreateServicePage.jsx`],theme:{extend:{}}})]).process('@tailwind base; @tailwind utilities;', {from:undefined});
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
      if(path.endsWith('/categories/')){
        if(window.state==='loading') return new Promise(resolve=>{window.loadCategories=()=>resolve({data:[{id:7,name:'Synthetic audio'}]});});
        if(window.state==='error'){window.state='loaded';throw Error('fixture');}
        if(window.state==='empty'){window.state='loaded';return {data:[]};}
        return {data:[{id:7,name:'Synthetic audio'}]};
      }
      if(path==='/api/vendors/vendors/1/amenities/') return {data:[{id:9,name:'Synthetic setup'}]};
      throw Error('Unexpected endpoint');
    },post:(path,data,config)=>{
      window.calls.push({path,entries:[...data.entries()].map(([key,value])=>[key,value instanceof File?value.name:value]),config});
      return new Promise((resolve,reject)=>{window.finish=()=>window.rejectPost?reject({response:{data:{detail:'Synthetic vendor rejection'}}}):resolve({data:{id:1}});});
    }};
  },state);
  await page.addScriptTag({content:bundle});return page;
}
async function shot(page,name){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`${artifacts}/${name}.png`,fullPage:true});}
for(const width of [320,390,1440]) test(`four steps, payload, pending and retry at ${width}`,async()=>{
 const page=await open(width);
 await page.getByLabel('Service Name').fill('Synthetic service');
 await page.getByRole('combobox',{name:/Category/}).click();await page.getByRole('option',{name:'Synthetic audio'}).click();
 await page.getByLabel('Description').fill('Synthetic description');await shot(page,`info-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect(page.getByRole('region',{name:'Pricing & Capacity'})).toBeFocused();
 await page.getByLabel('Price (ZAR)').fill('250');await page.getByLabel('Number of Guests').fill('20');
 await expect(page.getByRole('combobox',{name:'Location'})).toHaveText('Johannesburg');
 await page.getByLabel('Available Timeslots').fill('10:00-12:00');await shot(page,`pricing-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByLabel('Service Image',{exact:true}).focus();await expect(page.getByLabel('Service Image',{exact:true})).toBeFocused();
 await page.getByLabel('Service Image',{exact:true}).setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9S0AAAAASUVORK5CYII=','base64')});
 await page.getByRole('combobox',{name:'Amenities'}).click();await page.getByRole('option',{name:'Synthetic setup'}).click();await page.keyboard.press('Escape');await shot(page,`media-${width}`);
 await page.getByRole('button',{name:'Next',exact:true}).click();await shot(page,`review-${width}`);
 await page.evaluate(()=>window.rejectPost=true);await page.getByRole('button',{name:'Publish',exact:true}).click();
 await expect(page.getByRole('button',{name:'Saving...'})).toBeDisabled();await page.evaluate(()=>window.finish());
 await expect(page.getByRole('alert')).toContainText('Synthetic vendor rejection');
 await page.evaluate(()=>window.rejectPost=false);await page.getByRole('button',{name:'Publish',exact:true}).click();await page.evaluate(()=>window.finish());
 await expect(page.locator('#route')).toHaveText('/dashboard/service');
 const posts=await page.evaluate(()=>window.calls.filter(x=>typeof x==='object'));
 assert.equal(posts.length,2);assert.deepEqual(posts[0],posts[1]);
 assert.deepEqual(posts[0],{path:'/api/vendors/services/',entries:[['name','Synthetic service'],['category','7'],['description','Synthetic description'],['price','250'],['number_of_guests','20'],['max_capacity','100'],['location_tags','JHB'],['available_timeslots','10:00-12:00'],['image','synthetic.png'],['amenities','9']],config:{headers:{'Content-Type':'multipart/form-data'}}});
 await page.close();
});
for(const state of ['error','empty','loading'])test(`category ${state} and recovery`,async()=>{
 const page=await open(390,state);
 await expect(page.getByRole('combobox',{name:/Category/})).toBeDisabled();
 if(state==='loading'){await expect(page.getByRole('status')).toContainText('Loading categories');await page.evaluate(()=>window.loadCategories());}
 else await page.getByRole('button',{name:'Retry categories'}).click();
 await expect(page.getByRole('combobox',{name:/Category/})).toBeEnabled();await page.close();
});
test('Cancel keeps history navigation; steps remain ungated as before',async()=>{
 const page=await open(390);await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page.getByLabel('Service Name')).toHaveValue('');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.locator('#route')).toHaveText('/previous');await page.close();
});
