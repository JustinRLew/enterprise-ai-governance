import {policyVersion,controls,inputs,purposes,plus,replay,committee,assess} from './policy.mjs';
import {sample,today} from './sample.mjs';

const $=id=>document.getElementById(id);
const put=(id,v)=>{$(id).textContent=v;};
function el(tag,value='',cls=''){
  const n=document.createElement(tag);
  n.textContent=value;n.className=cls;
  return n;
}
function button(label,fn,primary=false){
  const b=el('button',label,primary?'primary':'');
  b.type='button';b.onclick=fn;return b;
}
function download(name,content){
  const a=el('a');
  a.download=name;
  a.href=URL.createObjectURL(new Blob([content],{type:name.endsWith('json')?'application/json':'text/plain'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
const badge=v=>el('span',v,'badge '+v.split(' ')[0]);
const box=(...parts)=>{const n=el('div','','line');n.append(...parts);return n;};
const bar=(...parts)=>{const n=el('div','','bar');n.append(...parts);return n;};
const tabs=['card','controls','monitor','history'];
const body=$('body');
let asOf=today,events=sample(),rows,current,id='AI-001',tab='card',save;
function go(next,section='card'){
  id=next;tab=section;render();
  if(innerWidth<=840)$('detail').scrollIntoView();
}
function render(){
  rows=replay(events,asOf).sort((a,b)=>a.id.localeCompare(b.id));
  put('date','SYNTHETIC EXERCISE / '+asOf);
  $('metrics').replaceChildren();
  for(const [label,total] of [['Registered uses',rows.length],
    ['High or critical',rows.filter(r=>r.score>=7).length],
    ['Paused',rows.filter(r=>r.status==='Paused').length],
    ['Review overdue',rows.filter(r=>r.overdue).length]]){
    const metric=el('div',label);metric.append(el('strong',total));$('metrics').append(metric);
  }
  const visible=rows.filter(r=>!$('filter').selectedIndex||r.status===$('filter').value);
  current=visible.find(r=>r.id===id)||visible[0];
  $('detail').hidden=!current;
  $('list').replaceChildren();
  if(!current){$('list').append(el('p','No matching records.','callout'));return;}
  id=current.id;
  for(const r of visible){
    const b=button('',()=>go(r.id));
    b.className='entry';b.setAttribute('aria-pressed',r.id===id);
    b.append(bar(el('strong',r.card.name),badge(r.status)),
      el('p',[r.id,r.card.owner,r.tier].join(' · ')));
    $('list').append(b);
  }
  const r=current;
  $('intro').replaceChildren(bar(el('small',r.id+' / VERSION '+r.version),badge(r.status)),
    el('h2',r.card.name),el('p',r.card.description));
  for(const name of tabs)$(name).setAttribute('aria-pressed',name===tab);
  body.replaceChildren();
  ({card,controls:checklist,monitor,history:timeline})[tab](r);
}
function card(r){
  const c=r.card;
  const pair=el('div','','pair');
  for(const [label,n,t] of [['Inherent risk',r.score,r.tier],['Residual risk',r.residual,r.residualTier]]){
    const item=el('div');item.append(el('span',label),el('strong',t+' · '+n+'/13'));pair.append(item);
  }
  const facts=el('div','','facts');
  for(const [label,value] of [['Business owner',c.owner],['Purpose',c.purpose],['Model version',c.model],
    ['Data classification',c.data],['Provider',c.vendor],['Next review',r.due||'After approval']]){
    const f=el('div');f.append(el('span',label),el('strong',value));facts.append(f);
  }
  body.append(pair,facts);
  if(r.previous){
    const old=r.previous;
    body.append(el('h3','Changes since v'+old.version));
    for(const key of old.changed)body.append(el('p',key+': '+old.card[key]+' → '+c[key]));
    body.append(el('p','Prior evidence and approval do not apply to this version.'));
  }
  const note=el('div','','callout');
  const example=r.id==='AI-001' && r.version===1;
  note.append(el('h3',example?'What if this tool starts drafting customer emails?':'Review this scope'),
    el('p',example?'Preview the impact of customer data, external hosting and a new purpose before recording a change.':
      (r.blockers.join(' · ')||'Reassess when the purpose, provider, model, owner or data changes.')));
  if(example)note.append(button('Preview customer use',()=>cardForm(r,true),true));
  note.append(button(r.status==='Reassess'?'Start reassessment':'Edit scope',()=>cardForm(r,false)));
  body.append(note);
}
function checklist(r){
  body.append(bar(el('h3','Evidence requirements'),badge(r.missing.length+' missing')),
    el('p','Evidence references are self-reported. Inspect the underlying records before deciding.'));
  for(const k of r.required){
    const evidence=r.evidence[k],waived=k==='continuity'&&r.active;
    const line=bar(el('strong',controls[k][0]));
    if(evidence)line.append(badge('Recorded'));
    else if(waived)line.append(badge('Conditional'));
    if(!evidence&&!r.approval)line.append(button('Add evidence',()=>action('evidence',k)));
    body.append(box(line,el('p',evidence?evidence.ref+' · '+evidence.actor:controls[k][2])));
  }
  if(r.exception)body.append(el('p','Continuity exception '+(r.active?'through ':'expired ')+r.exception.until+' · '+r.exception.reason));
  if(!r.approval&&!r.exception&&!r.evidence.continuity&&r.score<10)
    body.append(button('Grant continuity exception',()=>action('exception')));
  if(r.approval)body.append(el('p','Decision by '+r.approval.actor+' on '+r.approval.at+'. Current status: '+r.status+'.'));
  else if(r.status==='Ready')body.append(button('Record independent approval',()=>action('approve'),true));
  else body.append(el('p','Approval blocked · '+r.blockers.join(' · '),'callout'));
}
function monitor(r){
  body.append(el('h3','Unsupported output rate'),
    el('p',r.metric?r.metric.rate+'% · '+r.metric.at+' · '+r.metric.source:'No measurement recorded.'),
    el('p','A reported rate of 5% or more pauses this use and revokes approval. Recovery requires a new decision.'),
    button('Record measurement',()=>action('measure')),
    box(el('h3','Incident register'),el('p',r.incident?r.incident.detail+' · '+r.incident.actor+' · '+r.incident.at:'No active incident.'),
    button(r.incident?'Resolve incident':'Report incident',()=>action(r.incident?'resolve':'incident'))),
    box(el('h3','Review calendar'),el('p','Review every '+r.interval+' days after approval. '+(r.due?'Due '+r.due+'.':'Awaiting approval.')),
      el('p',r.exception?'Exception deadline: '+r.exception.until:'No continuity exception.')));
}
function timeline(r){
  body.append(el('h3','Decision history'));
  for(const e of [...r.history].reverse()){
    const entry=box(bar(el('strong',e.op+' · v'+(e.op==='revise'?e.version+1:e.version)),el('span',e.at)),
      el('p',e.actor+' · '+e.note));
    if(e.card)entry.append(el('p',[e.card.purpose,e.card.data,e.card.vendor,e.card.model].join(' / ')));
    if(e.control)entry.append(el('p',controls[e.control][0]));
    if(e.until)entry.append(el('p','Through '+e.until));
    if(e.op==='measure')entry.append(el('p',e.rate+'%'));
    body.append(entry);
  }
}
function modal(title,label,submit){
  put('problem','');put('heading',title);put('label',label);put('submit',submit);
  $('fields').replaceChildren();$('modal').showModal();
}
function field(label,key,value='',options=null){
  const wrapper=el('label',label);
  const n=el(options?'select':key==='note'?'textarea':'input');
  n.name=key;n.required=true;n.maxLength=400;
  if(options)for(const o of options)n.append(new Option(o,o));
  if(key==='note'){n.minLength=5;n.rows=2;}
  n.value=value;wrapper.append(n);return wrapper;
}
function split(...items){const line=el('div','','split');line.append(...items);return line;}
function commit(e,next){
  const more=[...events,e];
  replay(more,asOf);
  events=more;$('filter').selectedIndex=0;$('modal').close();go(e.id,next);
}
function cardForm(r,example){
  const c={purpose:purposes[0],data:inputs[0],vendor:'Internal',...r?.card};
  if(example)Object.assign(c,{purpose:purposes[1],data:inputs[2],vendor:'Fieldstone',description:'Draft customer emails from support notes for employee review.'});
  modal(r?'Review scope change':'Register a use case',r?r.id+' / V'+r.version:'NEW INTAKE',r?'Submit for reassessment':'Register');
  const preview=el('div','','callout');
  $('fields').append(split(field('Use case','name',c.name),field('Owner ID','owner',c.owner)),
    field('Intended use','description',c.description),
    split(field('Purpose','purpose',c.purpose,purposes),field('Data class','data',c.data,inputs)),
    split(field('Model version','model',c.model),field('Provider (Internal or name)','vendor',c.vendor)),preview,
    split(field('Submitted by','actor',c.owner),field('Reason','note',example?'Proposed expansion to customer communications.':'')));
  const update=()=>{
    try{
      const a=assess(Object.fromEntries(new FormData($('form'))));
      preview.textContent=(r?r.tier+' → ':'')+a.tier+' inherent risk · '+a.required.length+' controls · '+a.interval+'-day review cycle.'+
        (r?' Submitting resets the current evidence and approval.':'');
    }catch{preview.textContent='Complete the model card to preview the risk tier.';}
  };
  $('fields').oninput=update;update();
  save=({actor,note,...card})=>{
    const nextId='AI-'+String(Math.max(0,...rows.map(x=>Number(x.id.slice(3))))+1).padStart(3,'0');
    commit({op:r?'revise':'intake',actor,note,card,at:asOf,id:r?.id||nextId,version:r?.version||1},'card');
  };
}
function action(op,k){
  const r=current;
  const title={evidence:'Record '+controls[k]?.[0],exception:'Grant continuity exception',approve:'Independent approval',
    measure:'Record measurement',incident:'Report incident',resolve:'Resolve incident'}[op];
  modal(title,r.id+' / V'+r.version,'Save record');
  $('fields').oninput=null;
  $('fields').append(field('Actor ID','actor',op==='evidence'?r.card.owner:''));
  if(op==='measure'){
    const f=field('Unsupported outputs (%)','rate');
    Object.assign(f.lastChild,{type:'number',step:'any',min:'0',max:'100'});$('fields').append(f);
  }
  if(op==='exception')$('fields').append(field('Expires on (YYYY-MM-DD, max 30 days)','until',plus(asOf,14)));
  $('fields').append(field(op==='evidence'?'Evidence reference':'Rationale or source','note'));
  save=values=>{
    if(op==='measure')values.rate=Number(values.rate);
    if(k)values.control=k;
    commit({...values,op,id:r.id,version:r.version,at:asOf},['incident','resolve','measure'].includes(op)?'monitor':'controls');
  };
}
$('form').onsubmit=e=>{
  e.preventDefault();
  try{save(Object.fromEntries(new FormData(e.target)));}catch(err){put('problem',err.message);}
};
$('close').onclick=()=>$('modal').close();
$('new').onclick=()=>cardForm(null,false);
$('reset').onclick=()=>location.reload();
$('filter').onchange=()=>{tab='card';render();};
for(const key of tabs)$(key).onclick=()=>{tab=key;render();};
$('advance').onclick=()=>{asOf=plus(asOf,14);render();};
$('brief').onclick=()=>{
  modal('AI governance committee','PORTFOLIO REPORT','Download report');
  const report=committee(events,asOf);
  $('fields').append(el('pre',report));
  save=()=>download('committee.txt',report);
};
$('export').onclick=()=>download('governance.json',JSON.stringify({policyVersion,asOf,events},null,2));
$('load').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';
  if(!f)return;
  try{
    if(f.size>5000000)throw Error('Maximum history is 5 MB.');
    const p=JSON.parse(await f.text());
    if(p.policyVersion!==policyVersion||!replay(p.events,p.asOf).length)throw Error('Incompatible history.');
    if(!confirm('Replace the current session with this history?'))return;
    events=p.events;asOf=p.asOf;$('filter').selectedIndex=0;tab='card';put('error','');render();
  }catch(err){put('error',err.message);}
};
render();
