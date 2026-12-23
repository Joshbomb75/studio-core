'use strict';
// Supplementary audit after the freeze. A reachable state gets one entry regardless
// of how many distinct histories visit it. Compare every command at that state.
const fs=require('node:fs');
const path=require('node:path');
const {isDeepStrictEqual:same}=require('node:util');
for(const [game,names] of [['choir',['amber','cobalt']],['duel',['opal','jade']]]) {
  const judge=require('./'+game+'/judge.cjs');
  const keys=Object.keys(judge.initial()).sort();
  const key=s=>JSON.stringify(s,keys);
  const seen=new Set([key(judge.initial())]);
  const queue=[judge.initial()];
  const arms=names.map(name=>{
    const dir=path.join(__dirname,'results',name);
    const file=path.join(dir,'report.json');
    if(!fs.existsSync(file)) throw Error('Missing '+name);
    const evidence=JSON.parse(fs.readFileSync(file));
    const engine=require(path.join(dir,'play/game.js'));
    if(!same(engine.initial(),judge.initial())) throw Error(name+' initial state');
    return {name,engine,evidence};
  });
  let edges=0,live=0;
  for (const s of queue) {
    if(s.status==='live') live++;
    for (const action of judge.commands) {
      const t=judge.step(s,action);
      for(const {name,engine} of arms) {
        const input=JSON.parse(JSON.stringify(s));
        const result=engine.step(input,action);
        if(!same(s,input)||!same(result,t)) throw Error(JSON.stringify({name,s,action,t,result,input}));
      }
      edges++;
      if(t!==s) {
        const id=key(t);
        if(!seen.has(id)){seen.add(id);queue.push(t)}
      }
    }
  }
  for(const {name,evidence} of arms){
    for(const [fault,result] of Object.entries(evidence.mutations)) {
      if(result.triggered&&!seen.has(key(result.first.input))) console.log(name,fault,'first triggered on constructed state');
    }
  }
  console.log(game,seen.size,'unique states,',live,'live,',edges,'state/command pairs per arm');
}
