// Offline component tests: no app server, backend, credentials, or external requests.
// Run from frontend: node --test tests/synthetic/booking-layouts.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve('vite'))('esbuild');
const postcss = require('postcss');
const tailwind = require('tailwindcss');
let browser, bundle, css, artifacts;
const src = fileURLToPath(new URL('../../src/', import.meta.url));
const request = {id: 41, organizer: 1, organizer_username: 'organizer', resource_owner_id: 2,
  resource_display_name: 'Synthetic Brass', event_title: 'Synthetic Festival', status: 'pending',
  requested_start_at: '2026-12-12T18:00:00Z', requested_end_at: '2026-12-12T20:00:00Z', attendee_count: 100,
  created_at: '2026-11-30T10:00:00Z', event_draft: 9, workflow_state: 'requested'};
const booking = {id: 82, organizer: 1, resource_owner_id: 2, resource_display_name: 'Synthetic Brass',
  status: 'confirmed', start_at: request.requested_start_at, end_at: request.requested_end_at, attendee_count: 100};
before(async () => {
  artifacts = await mkdtemp(`${tmpdir()}/attica-booking-layouts-`);
  const output = await build({stdin: {contents: `
    import React from 'react'; import {createRoot} from 'react-dom/client';
    import {MemoryRouter, Routes, Route, useLocation} from 'react-router-dom';
    import AuthContext from './AuthContext';
    import Events from './Events'; import Artist from './BookArtistPage';
    import Service from './RequestToBook'; import Request from './BookingRequestPage';
    import Detail from './BookingDetailPage'; import Review from './ReviewPage';
    function Location() { const loc = useLocation(); return <output id="route">{loc.pathname}</output>; }
    createRoot(document.getElementById('root')).render(<AuthContext.Provider value={{tokens:{access:'synthetic'},user:{id:window.fixture.user || 1}}}>
      <MemoryRouter initialEntries={[window.fixture.path]}><Location/><Routes>
        <Route path="/events" element={<Events/>}/><Route path="/artists/:id/book" element={<Artist/>}/>
        <Route path="/services/:id/request" element={<Service/>}/>
        <Route path="/booking-request/:id" element={<Request schedulingOnly/>}/>
        <Route path="/bookings/:id" element={<Request/>}/><Route path="/legacy-bookings/:id" element={<Request legacyOnly/>}/>
        <Route path="/booking-detail/:id" element={<Detail/>}/><Route path="/review/:bookingId" element={<Review/>}/>
        <Route path="*" element={<p>Destination</p>}/>
      </Routes></MemoryRouter></AuthContext.Provider>);`, resolveDir:src, loader:'jsx'},
    bundle:true, write:false, outfile:'/tmp/booking-fixture.js', format:'iife', loader:{'.png':'dataurl'},
    define:{'process.env.NODE_ENV':'"test"'}});
  bundle = output.outputFiles.find(file => file.path.endsWith('.js')).text;
  const utilities = await postcss([tailwind({content:[`${src}/**/*.{js,jsx}`], theme:{extend:{}}})]).process('@tailwind base; @tailwind components; @tailwind utilities;', {from:undefined});
  css = utilities.css + await readFile(`${src}/styles/tokens.css`, 'utf8') + output.outputFiles.find(file => file.path.endsWith('.css')).text;
  browser = await chromium.launch({headless:true});
});
after(async () => { await browser?.close(); console.log(`Synthetic screenshots: ${artifacts}`); });
async function open(path, responses, {width=1440, user=1}={}) {
  const page = await browser.newPage({viewport:{width,height:1000}, timezoneId:'UTC'});
  await page.route('**/*', route => route.abort());
  await page.setContent('<html><head></head><body style="background:#f9fafb"><div id="root"></div></body></html>');
  await page.addStyleTag({content:css});
  await page.evaluate(({path,responses,user}) => {
    window.fixture = {path,user}; window.calls=[]; window.unexpected=[];
    window.fetch = async (input, options={}) => {
      const key = `${options.method || 'GET'} ${input}`;
      window.calls.push({key,body:options.body ? JSON.parse(options.body) : null});
      let response = responses[key];
      if (!response) {window.unexpected.push(key); response={status:404,data:{}};}
      if (Array.isArray(response)) response = response.length > 1 ? response.shift() : response[0];
      return new Response(JSON.stringify(response.data), {status:response.status || 200,headers:{'Content-Type':'application/json'}});
    };
  }, {path,responses,user});
  await page.addScriptTag({content:bundle});
  return page;
}
async function check(page, name) {
  assert.deepEqual(await page.evaluate(() => window.unexpected), []);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow');
  await page.screenshot({path:`${artifacts}/${name}.png`,fullPage:true});
  await page.close();
}
for (const width of [390,1000,1440]) {
  test(`seven layouts render without overflow at ${width}`, async () => {
    const events = await open('/events', {'GET /api/events/events/':{data:[{id:7,name:'Synthetic Festival',date:'2026-12-12',category:'Music',guest_count:100}]}}, {width});
    await expect(events.getByRole('link',{name:/Synthetic Festival/})).toHaveAttribute('href','/events/7');
    await expect(events.getByRole('heading',{name:'Events',exact:true})).toBeVisible();
    await expect(events.getByRole('link',{name:/My Work/})).toHaveCount(0);
    await check(events,`events-${width}`);
    const artist = await open('/artists/3/book', artistResponses(), {width});
    await expect(artist.getByLabel('Event',{exact:true})).toBeVisible();
    await check(artist,`artist-${width}`);
    const service = await open('/services/24/request', {'GET /api/vendors/services/24/':{data:{id:24,name:'Synthetic Sound',vendor:null}}}, {width});
    await expect(service.getByRole('link',{name:'Book inside an event'})).toHaveAttribute('href','/createEvent');
    await expect(service.locator('form')).toHaveCount(0);
    await check(service,`service-${width}`);
    const tracker = await open('/booking-request/41', {'GET /api/scheduling/requests/41/':{data:request}}, {width});
    await expect(tracker.getByRole('heading',{name:'Synthetic Festival'})).toBeVisible();
    await check(tracker,`tracker-${width}`);
    const legacy = await open('/bookings/41', {'GET /api/scheduling/requests/41/':{status:404,data:{}},'GET /api/chat/bookings/41/':{data:{id:41,event_name:'Legacy Festival',status:'pending',chatroom_id:6}}}, {width});
    await expect(legacy.getByRole('link',{name:'Open chat'})).toHaveAttribute('href','/dm/6?booking=41');
    await expect(legacy.getByText('Legacy chat booking #41')).toBeVisible();
    await check(legacy,`legacy-${width}`);
    const detail = await open('/booking-detail/82', {'GET /api/scheduling/bookings/82/':{data:booking}}, {width});
    await expect(detail.getByRole('heading',{name:'Synthetic Brass'})).toBeVisible();
    await check(detail,`detail-${width}`);
    const review = await open('/review/82', reviewResponses('completed'), {width});
    await expect(review.getByRole('group',{name:'Rating'})).toBeVisible();
    await check(review,`review-${width}`);
  });
}
function artistResponses() {return {
  'GET /api/artists/artists/3/':{data:{id:3,name:'Synthetic Brass',owner:2}},
  'GET /api/scheduling/resources/':{data:[{id:5,owner:2,display_name:'Synthetic Brass'}]},
  'GET /api/events/my-events/':{data:[{id:7,name:'Synthetic Festival'}]},
};}
function reviewResponses(status, reviews=[]) {return {
  'GET /api/scheduling/bookings/82/':{data:{...booking,status}},
  'GET /api/scheduling/reviews/?booking=82':{data:reviews},
};}
test('artist requires event, defaults attendees to one, retains input on failure and uses canonical request ID', async () => {
  const page = await open('/artists/3/book', {...artistResponses(),
    'POST /api/scheduling/requests/create/':[{status:400,data:{detail:'Synthetic conflict'}},{data:{id:41}}],
    'GET /api/scheduling/requests/41/':{data:request}});
  await page.getByLabel('Start date & time').fill('2026-12-12T20:00');
  await page.getByLabel('End date & time').fill('2026-12-12T22:00');
  await page.getByRole('button',{name:'Send booking request'}).click();
  assert.equal(await page.evaluate(() => window.calls.filter(x=>x.key.startsWith('POST')).length),0);
  await page.getByLabel('Event',{exact:true}).selectOption('7');
  await page.getByLabel('Message to artist').fill('Synthetic message');
  await page.getByRole('button',{name:'Send booking request'}).click();
  await expect(page.getByRole('alert')).toContainText('Synthetic conflict');
  await expect(page.getByLabel('Message to artist')).toHaveValue('Synthetic message');
  await page.getByRole('button',{name:'Send booking request'}).click();
  await expect(page.locator('#route')).toHaveText('/booking-request/41');
  const body = await page.evaluate(() => window.calls.find(x=>x.key.startsWith('POST')).body);
  assert.deepEqual(body,{resource_id:5,event_id:7,attendee_count:1,message:'Synthetic message',start_at:'2026-12-12T20:00:00.000Z',end_at:'2026-12-12T22:00:00.000Z'});
  await check(page,'artist-submitted');
});
for (const [state, label] of Object.entries({accepted_pending_checkout:'Accepted — not yet reserved',checkout_hold_active:'Checkout in progress',ready_for_publish:'Ready — publish your draft to confirm',checkout_hold_expired:'Checkout hold expired',released:'Hold released',booked:'Booked'})) {
  test(`draft tracker keeps ${state} distinct`, async () => {
    const page = await open('/booking-request/41',{'GET /api/scheduling/requests/41/':{data:{...request,status:'approved',workflow_state:state,hold_remaining_seconds:900,deposit_state:'deposit_required'}}});
    await expect(page.getByText(label,{exact:state!=='ready_for_publish'}).first()).toBeVisible();
    await expect(page.getByText('Confirmed for publish')).toHaveCount(0);
    await check(page,state);
  });
}
for (const live of [false,true]) test(`provider acceptance ${live ? 'opens returned booking' : 'reloads draft without reservation'}`, async () => {
  const accepted = {...request,status:'approved',workflow_state:'accepted_pending_checkout'};
  const page = await open('/booking-request/41', {
    'GET /api/scheduling/requests/41/':[{data:request},{data:accepted}],
    'POST /api/scheduling/requests/41/approve/':{data:live ? {booking:{id:82}} : {request:accepted}},
    'GET /api/scheduling/bookings/82/':{data:booking},
  },{user:2});
  await page.getByRole('button',{name:/Accept booking/i}).click();
  if (live) await expect(page.locator('#route')).toHaveText('/booking-detail/82');
  else await expect(page.getByText('You accepted this request')).toBeVisible();
  await check(page,`accept-${live}`);
});
for (const status of ['hold','confirmed','in_progress','reschedule_pending','cancelled','expired']) test(`review locked for ${status}`, async () => {
  const page = await open('/review/82',reviewResponses(status));
  await expect(page.getByText('Reviews are available after completion')).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
  await check(page,`review-locked-${status}`);
});
test('completed reviews use keyboard stars and unchanged payload; existing review is read only', async () => {
  const page = await open('/review/82',{...reviewResponses('completed'),'POST /api/scheduling/reviews/':{data:{id:99}}});
  await page.getByRole('radio',{name:'3 stars',exact:true}).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.getByLabel('Comment').fill('Synthetic review');
  await page.getByRole('button',{name:'Submit review'}).click();
  await expect(page.getByText('Thank you for your review!')).toBeVisible();
  assert.deepEqual(await page.evaluate(()=>window.calls.find(x=>x.key.startsWith('POST')).body),{booking:'82',rating:4,comment:'Synthetic review'});
  await check(page,'review-posted');
  const existing = await open('/review/82',reviewResponses('completed',[{id:99,reviewer_type:'organizer',rating:4,comment:'Synthetic review'}]));
  await expect(existing.getByText('Your review',{exact:true})).toBeVisible();
  await expect(existing.locator('form')).toHaveCount(0);
  await check(existing,'review-existing');
});
for (const live of [false,true]) test(`counter acceptance ${live ? 'uses returned booking ID' : 'reloads accepted draft'}`, async () => {
  const counter={...request,status:'counter_proposed',counter_start_at:request.requested_start_at,counter_end_at:request.requested_end_at};
  const accepted={...request,status:'approved',workflow_state:'accepted_pending_checkout'};
  const page=await open('/booking-request/41',{
    'GET /api/scheduling/requests/41/':[{data:counter},{data:accepted}],
    'POST /api/scheduling/requests/41/accept-counter/':{data:{request:accepted,...(live ? {booking:{id:82}} : {})}},
    'GET /api/scheduling/bookings/82/':{data:booking},
  });
  await page.getByRole('button',{name:'Review & Respond'}).click();
  await page.getByRole('button',{name:/Accept.*Counter/i}).click();
  if(live) await expect(page.locator('#route')).toHaveText('/booking-detail/82');
  else await expect(page.getByText('Accepted — not yet reserved')).toBeVisible();
  await check(page,`counter-accepted-${live}`);
});
test('completed booking review stays closed to a non-party', async () => {
  const page=await open('/review/82',reviewResponses('completed'),{user:3});
  await expect(page.getByRole('heading',{name:'Not your booking'})).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
  await check(page,'review-non-party');
});
test('canonical request never falls back to the legacy ID namespace', async () => {
  const page=await open('/booking-request/41',{'GET /api/scheduling/requests/41/':{status:404,data:{}}});
  await expect(page.getByText('Booking request not found or you do not have permission to view it.')).toBeVisible();
  assert.equal(await page.evaluate(()=>window.calls.some(call=>call.key.includes('/chat/bookings/'))),false);
  await check(page,'canonical-missing');
});
