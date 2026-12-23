// Fictional policy for a portfolio exercise. Pure event replay, no provider calls.
export const policyVersion = 'Harbor-1.0';
export const purposes = ['Internal summary','Customer communication','Decision support','Automated decision'];
export const inputs = ['Public','Internal','Customer','Sensitive'];
export const controls = {
  validation:['Output evaluation',2,'An independent test report with failure cases and acceptance criteria.'],
  privacy:['Privacy assessment',2,'Data flow, retention, access boundaries and minimization review.'],
  oversight:['Human oversight',2,'Named reviewer, escalation route and override test.'],
  supplier:['Vendor assessment',1,'Provider, contract scope, retention terms and incident notification.'],
  security:['Security review',1,'Documented threat assessment and control test results.'],
  continuity:['Continuity plan',1,'Fallback operating procedure and rehearsal record.']
};
const fields=['name','owner','purpose','data','model','vendor','description'];
const assert=(ok,reason)=>{if(!ok)throw Error(reason);};
const validText=(s,n=1)=>typeof s==='string' && s.trim().length>=n && s.length<=400;
const same=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase();
export function day(s){
  assert(typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0,10)===s,'Expected a valid calendar date.');
  return Date.parse(s)/86400000;
}
export function plus(s,n){return new Date((day(s)+n)*86400000).toISOString().slice(0,10);}
export function band(score){return score>=10?'Critical':score>=7?'High':score>=4?'Moderate':'Low';}
export function assess(card){
  assert(card && fields.every(k=>validText(card[k])),'Complete all model card fields.');
  const p=purposes.indexOf(card.purpose), d=inputs.indexOf(card.data);
  assert(p>=0&&d>=0,'Unsupported purpose or data classification.');
  const external=!same(card.vendor,'Internal');
  const score=1+[0,3,4,7][p]+[0,1,3,4][d]+Number(external);
  const required=['validation','security','continuity'];
  if(d>=2)required.push('privacy');
  if(p>0)required.push('oversight');
  if(external)required.push('supplier');
  const interval=score>=10?30:score>=7?60:score>=4?90:180;
  return {score,tier:band(score),required,interval,external};
}
export function summary(item,asOf){
  const {card,evidence,exception,approval,incident,metric}=item;
  const a=assess(card);
  const active=Boolean(exception && exception.version===item.version && day(exception.until)>=day(asOf));
  const missing=a.required.filter(k=>!evidence[k] && !(active && k==='continuity'));
  const credit=a.required.reduce((s,k)=>s+(evidence[k]?controls[k][1]:0),0);
  const residual=Math.max(1,a.score-Math.min(credit,Math.floor(a.score/2)));
  const due=approval ? plus(approval.at,a.interval) : null;
  const overdue=Boolean(due && day(asOf)>=day(due));
  const breached=Boolean(metric && metric.rate>=5);
  const blockers=missing.map(k=>controls[k][0]+' missing');
  if(incident)blockers.push('Unresolved incident');
  if(breached)blockers.push('Unsupported output rate at or above 5%');
  if(overdue)blockers.push('Scheduled review due');
  let status='In review';
  if(incident||breached)status='Paused';
  else if(approval && blockers.length)status='Reassess';
  else if(approval)status=active?'Conditional':'Approved';
  else if(!blockers.length)status='Ready';
  return {...a,active,missing,credit,residual,residualTier:band(residual),due,overdue,breached,blockers,status};
}

function apply(item,e){
  const {op,actor,at}=e;
  const a=assess(item.card);
  const s=summary(item,at);
  const independent=()=>assert(!same(actor,item.card.owner),'The owner cannot authorize this decision.');
  const unapproved=()=>assert(!item.approval,'Open a new review before changing an approved record.');
  if(op==='revise'){
    assess(e.card);
    const changed=fields.filter(k=>item.card[k]!==e.card[k]);
    assert(changed.length||s.overdue||s.status==='Reassess','Change a field or wait for a required reassessment.');
    item.previous={card:item.card,version:item.version,approval:item.approval,changed};
    item.version++;
    item.card=e.card;
    item.evidence={};
    item.exception=null;
    item.approval=null;
    // Active incidents and adverse measurements survive changes.
    if(!s.breached)item.metric=null;
  }else if(op==='evidence'){
    unapproved();
    assert(a.required.includes(e.control),'Control is not applicable.');
    assert(!item.evidence[e.control],'Evidence already recorded.');
    item.evidence[e.control]={ref:e.note,actor,at};
    if(e.control==='continuity')item.exception=null;
  }else if(op==='exception'){
    unapproved();independent();
    assert(a.score<10 && !item.exception && !item.evidence.continuity,'Continuity exception unavailable.');
    assert(day(e.until)>day(at)&&day(e.until)-day(at)<=30,'Use a future date within 30 days.');
    item.exception={until:e.until,actor,version:item.version,reason:e.note};
  }else if(op==='approve'){
    unapproved();independent();
    assert(s.status==='Ready','Resolve outstanding review blockers first.');
    assert(!Object.values(item.evidence).some(v=>same(v.actor,actor)),'Use a reviewer who did not submit evidence.');
    assert(!item.exception || !same(item.exception.actor,actor),'Exception grantor cannot approve the same release.');
    item.approval={actor,at,version:item.version,reason:e.note};
  }else if(op==='measure'){
    assert(Number.isFinite(e.rate)&&e.rate>=0&&e.rate<=100,'Rate must be between 0 and 100.');
    item.metric={rate:e.rate,at,source:e.note};
    if(e.rate>=5)item.approval=null;
  }else if(op==='incident'){
    assert(!item.incident,'Resolve the active incident first.');
    item.incident={at,actor,detail:e.note};
    item.approval=null;
  }else if(op==='resolve'){
    independent();
    assert(item.incident && !same(actor,item.incident.actor),'Use an independent incident reviewer.');
    item.incident=null;
  }else throw Error('Unknown event.');
}
export function replay(events,asOf){
  day(asOf);
  assert(Array.isArray(events)&&events.length<=5000,'Invalid event history.');
  const records=new Map();
  let last='';
  for(const e of events){
    assert(e && /^AI-[0-9]{3,6}$/.test(e.id)&&typeof e.id==='string','Invalid inventory ID.');
    day(e.at);
    assert(e.at>=last && e.at<=asOf,'Events must be ordered and within the reporting date.');
    last=e.at;
    assert(validText(e.actor)&&validText(e.note,5),'Identify the actor and provide at least five characters of evidence or rationale.');
    if(e.op==='intake'){
      assert(!records.has(e.id)&&e.version===1,'Invalid intake or duplicate ID.');
      assess(e.card);
      records.set(e.id,{id:e.id,card:e.card,version:1,evidence:{},exception:null,
        approval:null,incident:null,metric:null,history:[]});
    }else{
      const item=records.get(e.id);
      assert(item && e.version===item.version,'Unknown record or stale version.');
      apply(item,e);
    }
    records.get(e.id).history.push(e);
  }
  return [...records.values()].map(item=>({...item,...summary(item,asOf)}));
}
export function committee(events,asOf){
  const rows=replay(events,asOf);
  const total=status=>rows.filter(r=>r.status===status).length;
  const body=rows.map(r=>[
    r.id+' · '+r.card.name+' · v'+r.version+' · '+r.status,
    r.card.owner+' | '+r.tier+' inherent / '+r.residualTier+' residual',
    r.blockers.join(' / ') || (r.approval?'Next review '+r.due:'Independent approval required'),
    r.active?'Continuity exception through '+r.exception.until:'',
    r.incident?'Incident: '+r.incident.detail:'',
    r.metric?'Unsupported outputs: '+r.metric.rate+'% as of '+r.metric.at:'',
  ].filter(Boolean).join('\n'));
  return ['AI governance committee | '+asOf+' | '+policyVersion,
    rows.length+' uses · '+total('Paused')+' paused · '+total('Reassess')+' reassess · '+total('Conditional')+' conditional',
    ...body].join('\n\n')+'\n';
}
