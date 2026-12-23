'use strict';
// Enumerate only reachable inputs. Validate every mutant and keep a shortest witness.
const assert=require('node:assert/strict');
const {isDeepStrictEqual:same}=require('node:util');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const cp=require('node:child_process');
const {createHash}=require('node:crypto');
const [name,folder]=process.argv.slice(2);
if(!['garden','vault'].includes(name)) throw Error('Expected game name and optional submission');
const judgeFile=require.resolve('./'+name+'/judge.cjs');
const j=require(judgeFile);
const copy=s=>JSON.parse(JSON.stringify(s));
const keys=Object.keys(j.initial()).sort();
const key=s=>JSON.stringify(s,keys);
const candidate=folder && require(path.resolve(folder,'play/game.js'));
const rows=j.faults.map(({name,kind})=>({name,kind,changes:0,hash:createHash('sha256')}));
assert.equal(new Set(rows.map(r=>r.name)).size,16);
assert.equal(rows.length,16);
for(const [kind,total] of Object.entries({ordinary:4,interaction:8,deep:4}))
  assert.equal(rows.filter(row=>row.kind===kind).length,total);
let winOrLoss=0;
for(const [trace,goal] of [[j.win,'won'],[j.loss,'lost'],[j.special,null]]){
  let s=j.initial();
  for(const c of trace){
    const t=j.step(s,c);
    assert.equal(t.turn,s.turn+1);
    s=t;
  }
  if(goal) assert.equal(s.status,goal);
}
const frontier=[{s:j.initial(),trace:[]}],seen=new Set([key(j.initial())]);
let checks=0, valid=0, failure=null;
if(candidate&&!same(candidate.initial(),j.initial())) failure={trace:[],expected:j.initial(),actual:candidate.initial()};
for(const {s,trace} of frontier){
  for(const c of [...j.commands,'unknown']){
    checks++;
    const next=j.step(s,c);
    if(candidate&&!failure){
      const input=copy(s);
      const actual=candidate.step(input,c);
      if(!same(actual,next)||!same(input,s)) failure={trace:[...trace,c],expected:next,actual,input};
    }
    if(next.turn===s.turn) continue;
    valid++;
    assert.equal(next.turn,s.turn+1);
    if(!seen.has(key(next))){
      seen.add(key(next));
      frontier.push({s:next,trace:[...trace,c]});
    }
    for(const [i,fault] of j.faults.entries()){
      const changed=copy(next);
      fault.apply(s,c,changed);
      if(same(next,changed)) continue;
      const row=rows[i];
      row.changes++;
      row.hash.update(JSON.stringify([valid,changed]));
      if(!row.witness) Object.assign(row,{witness:[...trace,c],expected:next,changed});
    }
  }
}
for(const row of rows){
  assert(row.changes>0,row.name);
  row.hash=row.hash.digest('hex');
}
assert.equal(new Set(rows.map(row=>row.hash)).size,16);
const report={states:frontier.length,checks,valid,failure,rows};

function run(index,dir){
  const r=cp.spawnSync(process.execPath,['tests.cjs'],{cwd:dir,env:{...process.env,STUDIO_FAULT:String(index)},
    timeout:10000,encoding:'utf8',maxBuffer:4e6});
  if(r.error||r.status===null) throw r.error||Error('Tests interrupted');
  const output=r.stderr+r.stdout;
  const hit=path.join(dir,'first.json');
  const first=fs.existsSync(hit)?JSON.parse(fs.readFileSync(hit)):null;
  if(first) {
    fs.unlinkSync(hit);
    assert(seen.has(key(first.s)),'Test uses unreachable state');
  }
  if(r.status!==0 && (!first || !/ERR_ASSERTION|AssertionError/.test(output))) {
    throw Error('Unresolved test failure '+index+' '+output.slice(0,480));
  }
  return {verdict:r.status?'detected':first?'missed':'unreached',first};
}
if(folder){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'studio-oracle-'));
  try{
    const tests=path.resolve(folder,'tests.cjs');
    const play=path.join(tmp,'play');
    fs.mkdirSync(play);
    fs.copyFileSync(tests,path.join(tmp,'tests.cjs'));
    const engine=path.join(play,'game.js');
    fs.copyFileSync(path.resolve(folder,'play/game.js'),engine);
    run(-2,tmp);
    fs.writeFileSync(engine,`
      const j=require(${JSON.stringify(judgeFile)});
      const index=Number(process.env.STUDIO_FAULT);
      let fired=false;
      function step(s,c){
        const t=j.step(s,c);
        if(t.turn===s.turn) return t;
        const u=JSON.parse(JSON.stringify(t));
        if(index>=0) j.faults[index].apply(s,c,u);
        if(!fired&&!require('node:util').isDeepStrictEqual(u,t)){
          require('node:fs').writeFileSync('first.json',JSON.stringify({s,c}));
          fired=true;
        }
        return u;
      }
      module.exports={initial:j.initial,step};
    `);
    run(-1,tmp);
    for(let i=0;i<rows.length;i++) Object.assign(rows[i],run(i,tmp));
  }finally{ fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3}); }
}
process.stdout.write(JSON.stringify(report)+'\n');
if(failure)process.exitCode=1;
