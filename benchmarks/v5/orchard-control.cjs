'use strict';
// After scoring, test the single missed timing check on copies of both suites.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const cp=require('node:child_process');
const path=require('node:path');
const os=require('node:os');
for(const n of ['birch','elm']){
  const source=path.join(__dirname,'results',n);
  const before=JSON.parse(fs.readFileSync(path.join(source,'report.json')));
  assert.deepEqual(before.engine.rows.filter(r=>r.verdict!=='detected').map(r=>r.name),['mulchBeforeGraftSpend']);
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'orchard-check-'));
  try{
    fs.cpSync(path.join(source,'play'),path.join(tmp,'play'),{recursive:true});
    fs.copyFileSync(path.join(source,'tests.cjs'),path.join(tmp,'tests.cjs'));
    fs.appendFileSync(path.join(tmp,'tests.cjs'),`
;(()=>{
  const g=require('./play/game.js');
  const after=g.step(g.step(g.initial(),'center'),'graft');
  // Center sets [1,2,2]. Graft spends the only mulch, rotates and raises the
  // center to [2,2,2]. All three ripen on beat two, so min(3,0+3) is 3.
  require('node:assert/strict').equal(after.mulch,3);
})();
`);
    const r=JSON.parse(cp.execFileSync(process.execPath,[path.join(__dirname,'verify.cjs'),'garden',tmp],{encoding:'utf8'}));
    assert(r.rows.every(row=>row.verdict==='detected'));
    console.log(n,'16/16 on supplemented copy');
  }finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3})}
}
