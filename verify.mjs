import {readFileSync} from 'node:fs';
import {committee,policyVersion} from './policy.mjs';
import {sample,today} from './sample.mjs';

try {
  const file=process.argv[2];
  const packet=file?JSON.parse(readFileSync(file,'utf8')):{policyVersion,events:sample(),asOf:today};
  if(packet.policyVersion!==policyVersion)throw Error('Incompatible policy version');
  const cutoff=process.argv[3]||packet.asOf;
  if(cutoff<packet.asOf)throw Error('Choose a date on or after the export.');
  process.stdout.write(committee(packet.events,cutoff));
}catch(error){
  console.error('Cannot replay:',error.message);
  process.exitCode=1;
}
