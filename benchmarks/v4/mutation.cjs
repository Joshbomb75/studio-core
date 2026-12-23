'use strict';
// Replay the submitted tests unchanged. Never edit a submission.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const {isDeepStrictEqual:same} = require('node:util');
const [name,folder] = process.argv.slice(2);
const faults = require('./mutants.cjs')[name];
if (!faults) throw Error('Unknown game');
const judge = require('./'+name+'/judge.cjs');
const paths = require('./witness.cjs')(name,judge);
const engine = require(path.resolve(folder,'play/game.js'));

function run(change) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'studio-tests-'));
  try {
    fs.cpSync(path.join(folder,'play'),path.join(temp,'play'),{recursive:true});
    fs.copyFileSync(path.join(folder,'tests.cjs'),path.join(temp,'tests.cjs'));
    if (change) fs.appendFileSync(path.join(temp,'play/game.js'),`
;(() => {
  if(typeof module==='undefined') return;
  const original = module.exports.step;
  const inject = ({${change.toString()}})[${JSON.stringify(change.name)}];
  let fired = false;
  module.exports.step = function(input,cmd) {
    const t = original(input,cmd);
    if(t.turn===input.turn) return t;
    const altered = structuredClone(t);
    inject(input,cmd,altered);
    if (JSON.stringify(t)===JSON.stringify(altered)) return t;
    if(!fired) require('node:fs').writeFileSync(__dirname+'/../hit.json',JSON.stringify({input,cmd}));
    fired = true;
    return altered;
  };
})();
`);
    const r=cp.spawnSync(process.execPath,['tests.cjs'],{cwd:temp,timeout:20000,encoding:'utf8',maxBuffer:4e6});
    if(r.error || r.status===null) throw r.error||Error('Test did not finish');
    const hit=path.join(temp,'hit.json');
    const triggered=fs.existsSync(hit);
    if(r.status && !triggered) throw Error('Unexpected failure without injection: '+(r.stderr+r.stdout).slice(-600));
    return {detected:r.status!==0, triggered, ...(triggered ? {first:JSON.parse(fs.readFileSync(hit))}:{})};
  } finally {
    fs.rmSync(temp,{recursive:true,force:true,maxRetries:3});
  }
}
run();
run(({noop(){}}).noop);
const observations={};
for(const [key,inject] of Object.entries(faults)) {
  const witness=paths[key];
  if(!witness) throw Error('Unreachable '+key);
  let s=engine.initial();
  for(const cmd of witness.slice(0,-1)) s=engine.step(s,cmd);
  const cmd=witness.at(-1);
  const t=engine.step(s,cmd);
  const changed=structuredClone(t);
  inject(s,cmd,changed);
  if(same(changed,t)) throw Error('Ineffective witness '+key);
  observations[key]={witness,...run(inject)};
}
console.log(JSON.stringify(observations));
