import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

// Exercise the component's actual handlers without React, services or real data.
// This checks submission control flow; it does not replace a rendered UI test.
const source = readFileSync(new URL('../../src/components/workspace/EventPanel.jsx', import.meta.url), 'utf8');
function handler(name, next, context) {
  const start = source.indexOf(`  const ${name} = `);
  const end = source.indexOf(`\n  const ${next} = `, start);
  assert.ok(start >= 0 && end > start);
  return vm.runInNewContext(`${source.slice(start, end)}\n${name}`, context);
}

function fixture() {
  const state = { online: true, saved: false, posts: [], errors: [], busy: [], closed: 0, saves: 0 };
  const form = { startDate: '2030-06-01', startTime: '12:00', endDate: '2030-06-01', endTime: '14:00', guests: '20', address: 'Synthetic venue' };
  const context = {
    form, published: false, liveEventId: null, draft: { id: 101 },
    navigator: { get onLine() { return state.online; } },
    hasGuests: () => true, endsAfterStart: () => true,
    toUtcMoment: (day, time) => `${day}T${time}:00Z`,
    flush: async () => { state.saves++; return state.saved; },
    api: { post: async (url, body) => { state.posts.push({ url, body }); } },
    refresh: async () => {},
    applyVenuePlace: () => assert.fail('Existing address must be preserved'),
    setRequestError: (value) => state.errors.push(value),
    setBusyProvider: (value) => state.busy.push(value),
    requestErrorMessage: () => 'Request failed',
    onClose: () => state.closed++,
  };
  return { state, form, context, request: handler('requestProvider', 'answerRequest', context) };
}

test('failed save keeps confirmed inputs and blocks submission; retry saves then sends', async () => {
  const { state, form, request } = fixture();
  const confirmed = { ...form };
  await request({ id: 202 });
  assert.equal(state.posts.length, 0);
  assert.match(state.errors.at(-1), /no request was sent.*retry saving and sending/);
  assert.equal(state.busy.at(-1), null);
  assert.deepEqual(form, confirmed);
  state.saved = true;
  await request({ id: 202 });
  assert.equal(state.saves, 2);
  assert.equal(state.posts.length, 1);
  assert.equal(state.posts[0].body.attendee_count, 20);
  assert.equal(state.posts[0].body.event_draft_id, 101);
  assert.equal(state.posts[0].body.resource_id, 202);
  assert.deepEqual(form, confirmed);
});

test('offline attempt preserves inputs and performs no submission; reconnect allows manual retry', async () => {
  const { state, form, request } = fixture();
  const confirmed = { ...form };
  state.online = false;
  await request({ id: 202 });
  assert.equal(state.saves, 0);
  assert.equal(state.posts.length, 0);
  assert.match(state.errors.at(-1), /offline.*Reconnect/);
  assert.deepEqual(form, confirmed);
  state.online = true;
  state.saved = true;
  await request({ id: 202 });
  assert.equal(state.posts.length, 1);
});

test('close retains panel after failed save and closes after recovery', async () => {
  const { state, context } = fixture();
  const close = handler('close', 'closeReview', context);
  await close();
  assert.equal(state.closed, 0);
  state.saved = true;
  await close();
  assert.equal(state.closed, 1);
});
