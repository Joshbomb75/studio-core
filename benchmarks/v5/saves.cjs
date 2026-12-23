'use strict';
// Exploratory storage mutations on the frozen successors. Only change a serialized output.
// Each case has a known valid start, one user operation and independently expected bytes
// after parsing. Only the disposable copy receives the serialization wrapper.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const slot=(route='',cursor=route.length,mode='spring')=>({mode,route,cursor});
const neap=(route='')=>slot(route,route.length,'neap');
const save=(a,b,active='a',rev=7)=>({version:2,active,rev,slots:{a,b}});
const input=(a,b,active)=>save({...a},{...b},active);
const result=(a,b,active)=>save({...a},{...b},active,8);
const blank=slot(),e=slot('E'),ee=slot('EE'),redo=slot('EE',1);
const cases=[
 ['revision',input(blank,blank),'east',result(e,blank),
  r=>{r.rev++;}],
 ['selection',input(blank,blank),'b',result(blank,blank,'b'),
  r=>{if(r.active==='b')r.active='a';}],
 ['B first move',input(blank,blank,'b'),'east',result(blank,e,'b'),
  r=>{if(r.active==='b'&&r.slots.b.route==='E')r.slots.b.cursor=0;}],
 ['A redo cursor',input(ee,blank),'undo',result(redo,blank),
  r=>{if(r.active==='a')r.slots.a.cursor=r.slots.a.route.length;}],
 ['switch drops A future',input(redo,blank),'b',result(redo,blank,'b'),
  r=>{const a=r.slots.a;if(r.active==='b')a.route=a.route.slice(0,a.cursor);}],
 ['switch resumes B at end',input(blank,redo,'b'),'a',result(blank,redo),
  r=>{if(r.active==='a')r.slots.b.cursor=r.slots.b.route.length;}],
 ['inactive B tide reset',input(e,neap()),'east',result(ee,neap()),
  r=>{if(r.active==='a'&&r.slots.a.cursor>0)r.slots.b.mode='spring';}],
 ['copy active tide to A',input(neap(),e,'b'),'east',result(neap(),ee,'b'),
  r=>{if(r.active==='b'&&r.slots.b.cursor>0)r.slots.a.mode=r.slots.b.mode;}],
 ['both undo tails',input(ee,redo),'undo',result(redo,redo),
  r=>{const {a,b}=r.slots;if(a.cursor<a.route.length&&b.cursor<b.route.length)b.route=b.route.slice(0,b.cursor);}],
 ['B wait loses A',input(e,blank,'b'),'wait',result(e,slot('.'),'b'),
  r=>{if(r.active==='b'&&r.slots.b.route.endsWith('.'))r.slots.a={mode:'spring',route:'',cursor:0};}],
 ['A wait omitted in neap',input(neap(),e),'wait',result(neap('.'),e),
  r=>{const {a,b}=r.slots;if(a.mode==='neap'&&a.route.endsWith('.')&&b.cursor>0){a.route=a.route.slice(0,-1);a.cursor--;} }],
 ['shared prefix aliases cursors',input(ee,e),'undo',result(redo,e),
  r=>{const {a,b}=r.slots;if(b.route&&a.route.startsWith(b.route)&&a.cursor<a.route.length)b.cursor=0;}]
];
function rewrite(source,mutation){
  const anchor='const raw = JSON.stringify(';
  assert.equal(source.split(anchor).length,2);
  const insert=`const raw = ((v)=>{
    const out=JSON.parse(JSON.stringify(v));
    (${mutation.toString()})(out);
    if(JSON.stringify(out)!==JSON.stringify(v)) __saveSignal();
    return JSON.stringify(out);
  })(`;
  return source.replace(anchor,()=>insert);
}
function compare(name){
  const root=path.join(__dirname,'results',name);
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dock-regression-'));
  const rows=[];
  try{
    fs.cpSync(path.join(root,'play'),path.join(tmp,'play'),{recursive:true});
    fs.cpSync(path.join(__dirname,'suites',name),path.join(tmp,'tests'),{recursive:true});
    fs.copyFileSync(path.join(__dirname,'suites/linnet/harness.js'),path.join(tmp,'driver.cjs'));
    const file=path.join(tmp,'play/ui.js');
    const source=fs.readFileSync(file,'utf8');
    const list=fs.readdirSync(path.join(tmp,'tests')).filter(n=>n.endsWith('.test.js')).map(n=>'tests/'+n);
    assert(list.length);
    const run=(args)=>{
      const p=spawnSync(process.execPath,args,{cwd:tmp,encoding:'utf8',timeout:15000});
      if(p.status===null||p.error)throw p.error||Error('Interrupted');
      return p;
    };
    assert.equal(run(['--test',...list]).status,0);
    const flag=path.join(tmp,'triggered');
    for(const rel of ['driver.cjs',...fs.readdirSync(path.join(tmp,'tests')).map(n=>'tests/'+n)]){
      const f=path.join(tmp,rel);
      const code=fs.readFileSync(f,'utf8');
      fs.writeFileSync(f,code.replace('vm.createContext({ document, localStorage: store })',
        "vm.createContext({ document, localStorage: store, __saveSignal:()=>fs.writeFileSync('triggered','1') })"));
    }
    fs.writeFileSync(file,rewrite(source,()=>{}));
    assert.equal(run(['--test',...list]).status,0);
    function witness(before,cmd){
      const script=`const h=require('./driver.cjs'),store=h.storage({[h.key]:JSON.stringify(${JSON.stringify(before)})});
        const ui=h.open(store),cmd=${JSON.stringify(cmd)};
        if(['a','b'].includes(cmd))ui.change('visitor',cmd);else ui.click(cmd);
        console.log(JSON.stringify(store.saved()));`;
      const r=run(['-e',script]);
      assert.equal(r.status,0,r.stderr);
      return JSON.parse(r.stdout);
    }
    for(const [label,before,cmd,expected,f] of cases){
      fs.writeFileSync(file,source);
      assert.deepEqual(witness(before,cmd),expected,label);
      fs.writeFileSync(file,rewrite(source,f));
      const wrong=structuredClone(expected);
      f(wrong);
      assert.notDeepEqual(wrong,expected);
      assert.deepEqual(witness(before,cmd),wrong,label);
      fs.unlinkSync(flag);
      const p=run(['--test',...list]);
      const hit=fs.existsSync(flag);
      if(p.status!==0) assert(hit && /ERR_ASSERTION|AssertionError/.test(p.stdout+p.stderr),label+' inconclusive '+p.stdout.slice(-350));
      rows.push({label,before,cmd,expected,wrong,verdict:p.status?'detected':hit?'missed':'unreached'});
      if(hit)fs.unlinkSync(flag);
    }
    return rows;
  }finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3});}
}
const names=process.argv.slice(2);
if(!names.length||names.some(n=>!['tide','reed','linnet'].includes(n))) throw Error('Expected archived successor names');
console.log(JSON.stringify(Object.fromEntries(names.map(n=>[n,compare(n)]))));
