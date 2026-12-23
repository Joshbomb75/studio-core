'use strict';
const {isDeepStrictEqual:same}=require('node:util');
const mutants=require('./mutants.cjs');

function witnesses(name,engine) {
  const {initial,step,commands}=engine;
  let level=[{s:initial(),path:[]}];
  const found={},seen=new Set();
  while(level.length){
    const next=[];
    for(const {s,path} of level) for(const cmd of commands){
      const t=step(s,cmd);
      if(t.turn===s.turn) continue;
      for(const [key,change] of Object.entries(mutants[name])) {
        if(found[key]) continue;
        const changed=structuredClone(t);
        change(s,cmd,changed);
        if(!same(t,changed)) found[key]=[...path,cmd];
      }
      const id=JSON.stringify(t);
      if(t.status==='live' && !seen.has(id)) {
        next.push({s:t,path:[...path,cmd]});
        seen.add(id);
      }
    }
    level=next;
    if(Object.keys(found).length===Object.keys(mutants[name]).length) break;
  }
  return found;
}
module.exports=witnesses;
if(require.main===module) for(const name of ['choir','duel']) {
  const result=witnesses(name,require('./'+name+'/judge.cjs'));
  console.log(name,JSON.stringify(result));
  if(Object.keys(result).length!==Object.keys(mutants[name]).length) process.exitCode=1;
}
