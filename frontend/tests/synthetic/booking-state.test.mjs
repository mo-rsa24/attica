import test from 'node:test';
import assert from 'node:assert/strict';
import { getRequestPrimaryState, getRequestSecondaryStates, formatHoldTimer } from '../../src/components/booking/bookingState.js';

test('draft acceptance, timed hold, publication readiness and booking remain distinct', () => {
  const workflow = ['accepted_pending_checkout', 'checkout_hold_active', 'ready_for_publish', 'booked'];
  const labels = workflow.map(workflow_state => getRequestPrimaryState({status:'approved',workflow_state}).label);
  assert.deepEqual(labels,['Accepted, not reserved','Checkout in progress','Ready for publish','Booked']);
});
test('expired and released holds never imply a reservation', () => {
  for (const [workflow_state,label] of [['checkout_hold_expired','Hold expired'],['released','Hold released']]) {
    const request={status:'approved',workflow_state,hold_remaining_seconds:900};
    assert.equal(getRequestPrimaryState(request).label,label);
    assert.deepEqual(getRequestSecondaryStates(request),[]);
  }
});
test('existing-event approval is accepted without inventing a checkout workflow', () => {
  assert.deepEqual(getRequestPrimaryState({status:'approved'}),{key:'approved',label:'Accepted'});
});
test('hold timers and deposit state remain separate from acceptance', () => {
  const request={status:'approved',workflow_state:'checkout_hold_active',hold_remaining_seconds:90,deposit_state:'deposit_required'};
  assert.deepEqual(getRequestSecondaryStates(request),[
    {key:'hold_remaining',label:'Hold expires in 01:30'}, {key:'deposit_required',label:'Deposit required'},
  ]);
  assert.equal(formatHoldTimer(-1),'00:00');
  assert.equal(formatHoldTimer(3661),'01:01:01');
});
