// Run with SYNTHETIC_DEPS pointing to existing node_modules; no server or installs.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(resolve(process.env.SYNTHETIC_DEPS, '../package.json'));
const {build} = require('esbuild');
const {chromium} = require('playwright');
const root = resolve(import.meta.dirname, '../..');
const result = await build({stdin: {contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import VendorProfile from './src/VendorProfile.jsx'; createRoot(document.getElementById('root')).render(<VendorProfile/>);`, resolveDir: root, loader: 'jsx'}, bundle: true, write: false, nodePaths: [process.env.SYNTHETIC_DEPS], loader: {'.css': 'empty'}, plugins: [{name: 'synthetic', setup(b) {
 b.onResolve({filter: /^(\.\/AuthContext|react-router-dom|\.\/components\/booking)$/}, a => ({path:a.path, namespace:'fixture'}));
 b.onLoad({filter: /.*/, namespace:'fixture'}, a => ({resolveDir:root, loader:'jsx', contents: a.path.includes('AuthContext') ? `export const useAuth = () => window.fixture.auth;` : a.path.includes('booking') ? `import React from 'react'; export const EventSelector = p => p.open ? <div><button onClick={()=>p.onSelect({id:303})}>Select synthetic event</button><button onClick={p.onClose}>Close selector</button></div>:null; export const BookingModal = p => p.open ? <div data-testid="booking" data-props={JSON.stringify(p)}><button onClick={()=>p.onSuccess({id:404,chatroom_id:505})}>Complete fixture booking</button><button onClick={p.onClose}>Close booking</button></div>:null;` : `import React from 'react'; export const useParams=()=>({username:'synthetic-vendor'}); export const useNavigate=()=>p=>window.destination=p; export const Link=({to,...p})=><a href={to} {...p}/>;`}));
}}]});
const browser = await chromium.launch({headless:true});
try {
 const context = await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*', route => route.abort());
 await context.routeWebSocket('**/*', ws => ws.close());
 const page = await context.newPage();
 const vendor = {id:101,user_id:202,name:'Synthetic Vendor',rating:4.5,description:'Synthetic biography. '.repeat(20),email:'hidden@example.invalid',phone:'hidden-contact',services:[{id:606,name:'Synthetic Service',rating:4,price:50,image:'/fixture.png'}],reviews:[{id:707,user:'Synthetic Reviewer',date:'2026-01-01',rating:5,comment:'Synthetic review.'}]};
 async function mount({auth={user:{id:808,user_type:'organizer'},tokens:{access:'synthetic-token'}},data=vendor,mode='ok'}={}) {
  await page.goto('about:blank');
  await page.evaluate(({auth,data,mode})=>{
   window.fixture={auth}; window.calls=[];
   window.fetch=async (url,options)=>{window.calls.push({url,options}); if(url.startsWith('/api/vendors/')) {if(mode==='loading') return new Promise(()=>{}); return {ok:mode!=='error',status:503,json:async()=>data};} if(url==='/api/chat/rooms/') return {ok:mode!=='chat-error',json:async()=>mode==='chat-error'?{detail:'Synthetic denial'}:{id:909}}; throw Error('Unexpected fetch: '+url);};
  },{auth,data,mode});
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({content:readFileSync(resolve(root,'src/vendor-profile.css'),'utf8')});
  await page.addScriptTag({content:result.outputFiles[0].text});
 }
 await mount(); await page.getByRole('heading',{name:vendor.name,exact:true}).waitFor();
 assert.equal(await page.getByText('hidden-contact').count(),0);
 assert.equal(await page.getByText(/Superhost|Identity verified/).count(),0);
 assert.equal(await page.locator('.vp-avatar').getAttribute('src'),'/static/default_profile.jpg');
 await page.getByRole('button',{name:'Show more'}).click(); assert.equal(await page.locator('.vp-bio p').textContent(),vendor.description);
 assert.equal(await page.getByRole('link',{name:/Synthetic Service/}).getAttribute('href'),'/services/606');
 for(const width of [320,390,768,1440]) {await page.setViewportSize({width,height:1000}); assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow at ${width}`);}
 await page.getByRole('button',{name:'DM',exact:true}).click(); await page.waitForFunction(()=>window.destination==='/dm/909');
 let call=await page.evaluate(()=>window.calls.at(-1)); assert.deepEqual(JSON.parse(call.options.body),{organizer:808,vendor:202}); assert.equal(call.options.headers.Authorization,'Bearer synthetic-token');
 await page.getByRole('button',{name:'Request Booking'}).click(); await page.getByRole('button',{name:'Select synthetic event'}).click();
 await page.getByTestId('booking').waitFor(); call=await page.evaluate(()=>window.calls.at(-1)); assert.deepEqual(JSON.parse(call.options.body),{organizer:808,vendor:202,event:303});
 const props=JSON.parse(await page.getByTestId('booking').getAttribute('data-props')); assert.equal(props.providerType,'vendor'); assert.equal(props.chatroomId,909); assert.deepEqual(props.provider,{id:202,name:vendor.name,entity_id:101});
 await page.getByRole('button',{name:'Complete fixture booking'}).click(); assert.equal(await page.evaluate(()=>window.destination),'/dm/505?booking=404');
 await mount({auth:{user:null,tokens:null},data:{...vendor,services:[],reviews:[],description:''}}); await page.getByText('No reviews yet.').waitFor(); assert(await page.getByRole('button',{name:'DM',exact:true}).isDisabled()); assert.equal(await page.getByRole('button',{name:'Request Booking'}).count(),0); assert.equal(await page.locator('.vp-services').count(),0);
 await mount({auth:{user:{id:808,user_type:'vendor'},tokens:{access:'synthetic'}}}); await page.getByRole('heading',{name:vendor.name,exact:true}).waitFor(); assert.equal(await page.getByRole('button',{name:'Request Booking'}).count(),0);
 await mount({mode:'error'}); await page.getByRole('alert').waitFor(); assert.equal(await page.getByRole('alert').textContent(),'Failed to load vendor (503)');
 await mount({mode:'loading'}); await page.getByRole('status').waitFor(); assert.equal(await page.getByRole('status').textContent(),'Loading…');
 await mount({mode:'chat-error'}); await page.getByRole('button',{name:'DM',exact:true}).click(); await page.getByText('Synthetic denial').waitFor();
 await mount({data:{...vendor,user_id:null}}); await page.getByRole('button',{name:'DM',exact:true}).click(); await page.getByText("This vendor can't receive messages right now.").waitFor();
 console.log('PASS: network-blocked vendor fixtures, responsive layouts, visibility, fallback, loading/error, roles, DM and booking payloads/destinations');
 await context.close();
} finally {await browser.close();}
