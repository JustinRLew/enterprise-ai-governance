import {assess} from './policy.mjs';
export const today='2026-06-30';
const uses=[
 ['Case summarizer','Morgan Lee','Internal summary','Internal','Harbor Text 2','Internal','Summarize support notes for internal handoffs. No direct customer delivery.'],
 ['Dispute triage','Alex Reed','Decision support','Sensitive','Triage 3','Northstar AI','Suggest a dispute queue for a human specialist.'],
 ['Knowledge search','Priya Shah','Internal summary','Internal','Search 1','Internal','Find relevant procedures for staff questions.'],
 ['Service reply drafts','Jo Kim','Customer communication','Customer','Compose 4','Fieldstone','Draft replies for staff verification before sending.'],
 ['Fraud hold routing','Sam Cole','Automated decision','Sensitive','Risk 2','Internal','Route flagged payments into a temporary review hold.'],
 ['Public FAQ writer','Avery Chen','Customer communication','Public','Compose 4','Fieldstone','Prepare draft answers from public product documentation.']
];
export function sample(){
  const events=[];
  uses.forEach(([name,owner,purpose,data,model,vendor,description],i)=>{
    const id='AI-00'+(i+1);
    const card={name,owner,purpose,data,model,vendor,description};
    const at=i===2?'2025-11-01':'2026-06-10';
    const log=(op,actor,note,extra={})=>events.push({id,version:1,at,op,actor,note,...extra});
    log('intake',owner,'Register model and scope',{card});
    for(const control of assess(card).required){
      if((i===3&&control==='continuity')||(i===4&&control==='oversight'))continue;
      log('evidence',owner,id+' / '+control+' / report v1',{control});
    }
    if(i===3)log('exception','Jules Gray','Use the tested manual queue until the fallback rehearsal.',{until:'2026-07-08'});
    if(i!==4)log('approve','Taylor Fox','Independent review completed for this defined scope.');
    if(i===1)log('incident',owner,'Incorrect dispute routing reported in quality review.',{at:'2026-06-22'});
    if(i===5)log('measure',owner,'Quality sample QA-06, 100 responses.',{rate:6,at:'2026-06-28'});
    if(i===0)log('measure',owner,'Quality sample QA-15, 100 summaries.',{rate:1,at:'2026-06-28'});
  });
  return events.sort((a,b)=>a.at.localeCompare(b.at));
}
