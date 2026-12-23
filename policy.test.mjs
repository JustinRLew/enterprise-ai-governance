import test from 'node:test';
import assert from 'node:assert/strict';
import {replay,assess,plus,committee,day,band} from './policy.mjs';
import {sample,today} from './sample.mjs';

const input=sample();
const lookup=(id='AI-001',events=input,at=today)=>replay(events,at).find(r=>r.id===id);
const one=lookup();
const change={...one.card,purpose:'Customer communication',data:'Customer',vendor:'Fieldstone'};
const act=(op,extra={})=>({id:'AI-001',version:1,actor:'reviewer',at:today,note:'Test evidence',op,...extra});
const revise=act('revise',{card:change});
const changed=[...input,revise];
const add=(op,extra={})=>act(op,{version:2,...extra});
const evidence=lookup('AI-001',changed).required.map(control=>add('evidence',{actor:'Analyst',control}));
const ready=[...changed,...evidence];

test('portfolio statuses',()=>{
  const statuses=replay(input,today).map(r=>r.status);
  assert.equal(statuses.filter(s=>s==='Paused').length,2);
  assert.equal(lookup('AI-003').status,'Reassess');
  assert.equal(lookup('AI-004').status,'Conditional');
  assert.equal(one.status,'Approved');
});
test('material changes preserve old decision and reset the evidence',()=>{
  const r=lookup('AI-001',changed);
  assert.equal(r.version,2);
  assert.equal(r.previous.approval.actor,'Taylor Fox');
  assert.equal(r.approval,null);
  assert.equal(r.score,8);
  assert.equal(r.missing.length,6);
  assert.equal(r.tier,'High');
  assert.equal(r.metric,null);
});
test('same scope cannot be used for an early renewal',()=>{
  assert.throws(()=>replay([...input,act('revise',{card:one.card})],today));
});
test('review due permits renewal but requires fresh evidence',()=>{
  const r=lookup('AI-003');
  const next=lookup(r.id,[...input,act('revise',{id:r.id,card:r.card})]);
  assert.equal(next.status,'In review');
  assert.equal(next.version,2);
});
test('partial evidence cannot authorize a release',()=>{
  assert.throws(()=>replay([...changed,evidence[0],add('approve')],today));
});
test('stale events are rejected',()=>{
  assert.throws(()=>replay([...changed,act('approve')],today),/stale/);
});
test('evidence credits capped at half of inherent risk',()=>{
  const r=lookup('AI-001',ready);
  assert.equal(r.residual,4);
  assert.equal(r.status,'Ready');
});
test('no approval by owner or evidence submitter',()=>{
  for(const actor of ['  MORGAN LEE ','analyst'])
    assert.throws(()=>replay([...ready,add('approve',{actor})],today));
});
test('independent approval and review interval',()=>{
  const ok=[...ready,add('approve')];
  assert.equal(lookup('AI-001',ok).status,'Approved');
  assert.equal(lookup('AI-001',ok,plus(today,60)).status,'Reassess');
});
test('critical uses cannot receive exceptions',()=>{
  const r=act('revise',{card:{...change,purpose:'Automated decision'}});
  assert.throws(()=>replay([...input,r,add('exception',{until:plus(today,7)})],today));
});
test('waiver grants no control credit and expires after its last day',()=>{
  const r=lookup('AI-004',input,'2026-07-08');
  assert.equal(r.status,'Conditional');
  const later=lookup('AI-004',input,'2026-07-09');
  assert.equal(later.status,'Reassess');
  assert.equal(later.credit,r.credit);
  assert.deepEqual(later.missing,['continuity']);
});
test('exception may not authorize its own release',()=>{
  const partial=ready.filter(e=>!(e.version===2&&e.control==='continuity'));
  const waiver=add('exception',{until:plus(today,30)});
  assert.throws(()=>replay([...partial,waiver,add('approve')],today),/grantor/);
  assert.throws(()=>replay([...partial,{...waiver,until:plus(today,31)}],today));
  assert.equal(lookup('AI-001',[...partial,waiver,add('approve',{actor:'Independent'})]).status,'Conditional');
});
test('incident survives version change',()=>{
  const paused=[...input,act('incident'),revise];
  assert.equal(lookup('AI-001',paused).status,'Paused');
  assert.throws(()=>replay([...paused,add('resolve')],today));
});
test('independent incident resolution does not restore approval',()=>{
  const cleared=[...input,act('incident'),act('resolve',{actor:'Independent'})];
  assert.equal(lookup('AI-001',cleared).status,'Ready');
});
test('inclusive breach and recovery need reapproval',()=>{
  const breach=[...input,act('measure',{rate:5})];
  assert.equal(lookup('AI-001',breach).status,'Paused');
  assert.equal(lookup('AI-001',[...breach,act('measure',{rate:2})]).status,'Ready');
});
test('invalid monitoring data rejected',()=>{
  for(const rate of [101,-2,NaN,'4',Infinity])assert.throws(()=>replay([...input,act('measure',{rate})],today));
});
test('event date validation',()=>{
  assert.throws(()=>day('2026-02-29'));
  assert.throws(()=>replay([...input,act('incident',{at:'2026-04-01'})],today));
  assert.throws(()=>replay(input,'2026-06-10'));
});
test('cannot overwrite an inventory record',()=>{
  assert.throws(()=>replay([...input,act('intake',{card:one.card})],today));
});
test('unknown commands, controls and classifications rejected',()=>{
  assert.throws(()=>replay([...input,act('deploy')],today));
  assert.throws(()=>replay([...changed,add('evidence',{control:'other'})],today));
  assert.throws(()=>assess({...one.card,data:'Unknown'}));
});
test('risk boundaries and repeatable report',()=>{
  assert.deepEqual([3,4,7,10].map(band),['Low','Moderate','High','Critical']);
  assert.equal(committee(input,today),committee(sample(),today));
});
