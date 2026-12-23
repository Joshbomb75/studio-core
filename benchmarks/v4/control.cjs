'use strict';
// Post-trial diagnostic. Test whether one precise settlement assertion kills the survivor.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const cp=require('node:child_process');
const assert=require('node:assert/strict');
for(const arm of ['jade','opal']){
  const dir=path.join(__dirname,'results',arm);
  const before=JSON.parse(fs.readFileSync(path.join(dir,'report.json')));
  assert.equal(before.mutations.guardCap.detected,false);
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'studio-control-'));
  try {
    fs.cpSync(path.join(dir,'play'),path.join(temp,'play'),{recursive:true});
    fs.copyFileSync(path.join(dir,'tests.cjs'),path.join(temp,'tests.cjs'));
    fs.appendFileSync(path.join(temp,'tests.cjs'),`
;(() => {
  const game=require('./play/game.js');
  const s=['first','mirror','second'].reduce(game.step,game.initial());
  require('node:assert/strict').equal(s.guard,0);
})();
`);
    const output=cp.execFileSync(process.execPath,[path.join(__dirname,'mutation.cjs'),'duel',temp],{encoding:'utf8'});
    const results=Object.values(JSON.parse(output));
    assert.equal(results.length,5);
    assert(results.every(t=>t.detected));
    console.log(arm,'with extra assertion: 5/5 faults detected');
  } finally {
    fs.rmSync(temp,{recursive:true,force:true,maxRetries:3});
  }
}
